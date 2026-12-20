
from fastapi import APIRouter, UploadFile, File, HTTPException
from starlette.concurrency import run_in_threadpool
from app.services.gemini_service import analyse_credit_report

import pymupdf

router = APIRouter()


def extract_pdf_text(contents: bytes):
    """
    Extract native PDF text first.
    If a page has no extractable text, use Tesseract OCR.
    """

    document = pymupdf.open(
        stream=contents,
        filetype="pdf"
    )

    pages = []

    try:
        for page_number, page in enumerate(document, start=1):

            # Step 1: Normal text extraction
            text = page.get_text("text").strip()

            # Step 2: OCR only if native text is unavailable
            if not text:
                text_page = page.get_textpage_ocr(
                    language="eng",
                    dpi=200,
                    full=True
                )

                text = page.get_text(
                    "text",
                    textpage=text_page
                ).strip()

            pages.append({
                "page": page_number,
                "text": text
            })

    finally:
        page_count = len(document)
        document.close()

    # Preserve page numbers for Gemini
    extracted_text = "\n\n".join(
        f"PAGE {page['page']}:\n{page['text']}"
        for page in pages
        if page["text"]
    )

    return extracted_text, page_count


@router.post("/upload")
async def upload_report(file: UploadFile = File(...)):

    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported"
        )

    contents = await file.read()

    if not contents.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400,
            detail="Invalid PDF File"
        )

    try:
        # PDF extraction and OCR
        extracted_text, page_count = await run_in_threadpool(
            extract_pdf_text,
            contents
        )

        if not extracted_text.strip():
            raise HTTPException(
                status_code=422,
                detail="No readable text found in PDF, even after OCR"
            )

        # Existing Gemini extraction
        analysis = await run_in_threadpool(
            analyse_credit_report,
            extracted_text
        )

        if analysis is None:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response"
            )

        accounts = [
            account.model_dump()
            for account in analysis.accounts
        ]

        # Calculate total EMI from active accounts
        total_active_emi = sum(
            account.emi_amount or 0
            for account in analysis.accounts
            if account.account_status
            and account.account_status.strip().lower()
            in ["active", "payment delayed"]
        )

        return {
            "filename": file.filename,
            "pages": page_count,
            "accounts": accounts,
            "summary": {
                "total_accounts": len(accounts),
                "total_active_emi": total_active_emi,
            },
            "profile": analysis.profile.model_dump()
        }

    except HTTPException:
        raise

    except Exception as e:
        print(f"Report Processing Error: {e}")

        raise HTTPException(
            status_code=500,
            detail="Could not process file"
        )
