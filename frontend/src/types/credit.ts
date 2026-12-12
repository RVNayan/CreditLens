export interface LoanAccount {
  lender: string;
  account_number: string | null;
  account_type: string;
  account_status: string | null;
  payment_frequency: string | null;

  outstanding_balance: number | null;
  sanctioned_amount: number | null;
  credit_limit: number | null;
  overdue_amount: number | null;

  emi_amount: number | null;
  last_payment_date: string | null;

  date_opened: string | null;
  date_closed: string | null;

  source_pages: number[];
}

export interface CreditProfile {
  consumer_name: string | null;
  bureau: string | null;
  date_gen: string | null;
  credit_score: number | null;
}

export interface AnalysisResult {
  filename: string;
  pages: number;
  accounts: LoanAccount[];
  summary: {
    total_accounts: number;
    total_active_emi: number;
  };
  profile: CreditProfile;
}