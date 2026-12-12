from fastapi import APIRouter, UploadFile, File, HTTPException
from starlette.concurrency import run_in_threadpool
from app.services.gemini_service import analyse_credit_report


import pymupdf
import io

router = APIRouter()

@router.post("/upload")
async def upload_report(file: UploadFile = File(...)):
    
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=400,
            detail = "Only PDF files are supported"
        )
    
    contents = await file.read()
    if not contents.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400,
            detail="Invalid PDF File"
        )
        
    try:
        document = pymupdf.open(
            stream=contents,
            filetype="pdf"
        )
        extracted_text = "\n".join(
            page.get_text() for page in document
        )
        
        pages = []
        for page_number, page in enumerate(document, start=1):
            text = page.get_text()
            if text.strip():
                pages.append({
                    "page": page_number,
                    "text": text
                })
        
        page_count  = len(document)
        document.close()
        
        if not extracted_text.strip():
            raise HTTPException(
                status_code=422,
                detail="No text Found, OCR may be required"
            )

        
        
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

        # Calculate total EMI from currently active accounts only.
        total_active_emi = sum(
            account.emi_amount or 0
            for account in analysis.accounts
            if account.account_status
            and account.account_status.lower() in ["active", "payment delayed"]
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
    except Exception:
        raise
    
    except Exception as e:
        print(f"Report Processing Error: {e}")
        
        raise HTTPException(
            status_code=500,
            detail="Couldnt Process File"
        )