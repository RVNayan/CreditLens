
from fastapi import APIRouter, UploadFile, File, HTTPException
from starlette.concurrency import run_in_threadpool

from app.services.gemini_service import analyse_credit_report
from app.services.extractor import extract_file_text

from pathlib import Path

router = APIRouter()


SUPPORTED_EXTENSIONS = {
    ".pdf",
    ".png",
    ".jpg",
    ".jpeg",
    ".tif",
    ".tiff",
    ".bmp",
    ".webp",
    ".gif",
}


@router.post("/upload")
async def upload_report(file: UploadFile = File(...)):

    filename = file.filename or "uploaded_file"
    extension = Path(filename).suffix.lower()

    # Validate file extension
    if extension not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail="Unsupported file format"
        )

    contents = await file.read()

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    try:
        # PDF or image extraction
        extracted_text, page_count = await run_in_threadpool(
            extract_file_text,
            contents,
            filename
        )

        if not extracted_text.strip():
            raise HTTPException(
                status_code=422,
                detail="No readable text found in the uploaded file"
            )

        # Existing Gemini analysis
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
            "filename": filename,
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

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    except Exception as e:
        print(f"Report Processing Error: {e}")

        raise HTTPException(
            status_code=500,
            detail="Could not process file"
        )
