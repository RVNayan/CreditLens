import os
import json
from google.genai import types
from google import genai
from dotenv import load_dotenv
from pydantic import BaseModel, Field
from typing import Optional, Literal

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

You are an expert financial document extraction system specialising in Indian CIBIL credit reports.

Analyse the supplied credit report text and extract all loan and credit account information


Extract the following information from the credit report:

A. consumer_name:
   Name of the person whose credit report is being analysed.

B. bureau:
   Credit bureau that generated the credit score/report.
   Examples: TransUnion CIBIL, Experian, Equifax, CRIF High Mark.

C. Report Date:
   The Date where the report was generated.
   
D. credit_score:
   Extract the numeric credit score exactly as reported.
   
1. lender
2. account_number
3. account_type
4. account_status
5. payment_frequency
6. outstanding_balance
7. sanctioned_amount
8. credit_limit
9. overdue_amount
10. emi_amount
11. last_payment_date
12. date_opened
13. date_closed
14. source_pages

EXTRACTION RULES:

- Extract all accounts, including active, closed, written-off and payment-delayed accounts.
- Do not combine multiple accounts belonging to the same lender.
- Preserve the account number exactly as displayed, including masking.
- Extract EMI Amount only from the field explicitly labelled "EMI Amount".
- Extract Last Payment Date only from the field explicitly labelled "Last Payment Date".
- Do not confuse the "Last Payment" amount with "Last Payment Date".
- Do not use Date Opened, Payment Start Date or Last Updated Date as the Last Payment Date.
- Do not calculate EMI using outstanding balance, sanctioned amount, interest rate or repayment tenure.
- If EMI Amount is shown as "-", return null.
- If Last Payment Date is shown as "-", return null.
- If a value is unavailable or unclear, return null.
- Extract overdue amount separately from outstanding balance.
- Preserve the reported account status, such as Active, Closed, Payment Delayed or Written-off.
- Convert monetary values into numeric values without currency symbols or thousands separators.
- Format dates as YYYY-MM-DD.
- Include the page number where the account information appears.
- Do not invent or infer any missing information.

Return only valid structured JSON matching the supplied response schema.

The output must contain an accounts array, with one object for every account found.
  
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
    account_number: Optional[str] = None
    account_type: str

    account_status: Optional[str] = None
    payment_frequency: Optional[str] = None

    outstanding_balance: Optional[float] = None
    sanctioned_amount: Optional[float] = None
    credit_limit: Optional[float] = None
    overdue_amount: Optional[float] = None

    emi_amount: Optional[float] = None
    last_payment_date: Optional[str] = None

    date_opened: Optional[str] = None
    date_closed: Optional[str] = None

    source_pages: list[int] = Field(default_factory=list)


class CreditProfile(BaseModel):
    consumer_name: Optional[str] = None
    bureau: Optional[str] = None
    date_gen: Optional[str] = None
    credit_score: Optional[int] = None
    
class CreditReportAnalysis(BaseModel):
    profile: CreditProfile

    accounts: list[LoanAccount] = Field(default_factory=list)

    