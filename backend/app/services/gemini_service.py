import os
import json
from google.genai import types
from google import genai
from dotenv import load_dotenv
from pydantic import BaseModel

load_dotenv()

client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY"),
    http_options=types.HttpOptions(
        timeout=120000,
        retry_options=types.HttpRetryOptions(
            attempts=5,
            initial_delay=2.0,
            max_delay=30.0,
            exp_base=2.0,
            jitter=1.0,
            http_status_codes=[
                408, 429, 500, 502, 503, 504
            ]
        )
    )
)

def analyse_credit_report(extracted_text: str):
    prompt = f"""
    Analyse this credit report.

    Extract all loan and credit accounts.

    Return JSON with this structure:

    {{
      "accounts": [
        {{
          "lender": "HDFC BANK",
          "account_type": "Credit Card",
          "outstanding_balance": 2371,
          "sanctioned_amount": null,
          "credit_limit": 57000
        }}
      ]
    }}

    Rules:
    - Include every account separately.
    - Use null for unavailable fields.
    - Do not infer missing values.
    - Return numeric amounts without currency symbols.
    - Distinguish outstanding balance, sanctioned
      amount and credit limit.
    - Do not include explanatory text.

    CREDIT REPORT:
    {extracted_text}
    """
    
    response = client.models.generate_content(
    model="gemini-3.5-flash-lite",
    contents = prompt,
    config=types.GenerateContentConfig(
            response_mime_type = "application/json",
            response_schema = CreditReportAnalysis,
        ),
    )
    
    return response.parsed

class LoanAccount(BaseModel):
    lender: str
    account_type: str
    outstanding_balance: float | None
    sanctioned_amount: float | None
    credit_limit: float | None


class CreditReportAnalysis(BaseModel):
    accounts: list[LoanAccount]

    