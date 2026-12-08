
import { useState } from "react";

interface LoanAccount {
  lender: string;
  account_type: string;
  outstanding_balance: number | null;
  sanctioned_amount: number | null;
  credit_limit: number | null;
}

interface AnalysisResult {
  filename: string;
  pages: number;
  accounts: LoanAccount[];
}

const formatINR = (value: number | null) => {
  if (value === null || value === undefined) {
    return "Not Available";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
};

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleUpload = async () => {
    if (!file) {
      setError("Please select a PDF first.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(
        "http://localhost:8000/api/upload",
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Analysis failed");
      }

      setResult(data);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  };

  const totalOutstanding =
    result?.accounts.reduce(
      (total, account) =>
        total + (account.outstanding_balance ?? 0),
      0
    ) ?? 0;

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8">

      <div className="max-w-6xl mx-auto">

        <h1 className="text-3xl font-bold">
          CreditLens
        </h1>

        <p className="text-slate-400 mt-2">
          AI-powered credit report analysis
        </p>

        {/* Upload Section */}

        <section className="mt-10 rounded-xl border
                            border-slate-700 bg-slate-900 p-8">

          <h2 className="text-xl font-semibold">
            Upload Credit Report
          </h2>

          <input
            type="file"
            accept=".pdf,application/pdf"
            className="
                mt-6 block w-full text-sm text-slate-300
                bg-slate-800
                border border-slate-600 rounded-lg
                file:mr-4 file:py-3 file:px-5
                file:border-0
                file:bg-emerald-600
                file:text-white
                file:font-semibold
                hover:file:bg-emerald-500
                file:cursor-pointer
              "            
              onChange={(e) =>
              setFile(e.target.files?.[0] ?? null)
            }
          />

          <button
            onClick={handleUpload}
            disabled={loading || !file}
            className="mt-6 rounded-lg bg-blue-600
                       px-6 py-3 font-medium
                       hover:bg-blue-500
                       disabled:opacity-50"
          >
            {loading ? "Analysing Report..." : "Analyse Report"}
          </button>

          {loading && (
            <p className="mt-4 text-blue-400">
              Extracting PDF and analysing with Gemini.
              This may take a few moments.
            </p>
          )}

          {error && (
            <p className="mt-4 text-red-400">
              {error}
            </p>
          )}

        </section>

        {/* Analysis Results */}

        {result && (
          <section className="mt-10 space-y-6">

            <div>
              <h2 className="text-2xl font-semibold">
                Analysis Results
              </h2>

              <p className="text-slate-400 mt-1">
                {result.filename} · {result.pages} pages
              </p>
            </div>

            {/* Summary Cards */}

            <div className="grid grid-cols-1
                            md:grid-cols-2 gap-4">

              <div className="rounded-xl bg-slate-900
                              border border-slate-700 p-6">

                <p className="text-slate-400 text-sm">
                  Total Loan Accounts
                </p>

                <p className="text-3xl font-bold mt-2">
                  {result.accounts.length}
                </p>

              </div>

              <div className="rounded-xl bg-slate-900
                              border border-slate-700 p-6">

                <p className="text-slate-400 text-sm">
                  Total Outstanding Balance
                </p>

                <p className="text-3xl font-bold mt-2">
                  {formatINR(totalOutstanding)}
                </p>

              </div>

            </div>

            {/* Loan Accounts Table */}

            <div className="rounded-xl border
                            border-slate-700 bg-slate-900
                            overflow-x-auto">

              <div className="p-6">
                <h3 className="text-xl font-semibold">
                  Loan Account Details
                </h3>
              </div>

              <table className="w-full text-sm text-left">

                <thead className="bg-slate-800 text-slate-300">
                  <tr>
                    <th className="p-4">Lender</th>
                    <th className="p-4">Account Type</th>
                    <th className="p-4">Outstanding</th>
                    <th className="p-4">Sanctioned Amount</th>
                    <th className="p-4">Credit Limit</th>
                  </tr>
                </thead>

                <tbody>
                  {result.accounts.map((account, index) => (
                    <tr
                      key={index}
                      className="border-t border-slate-800
                                 hover:bg-slate-800/50"
                    >
                      <td className="p-4 font-medium">
                        {account.lender}
                      </td>

                      <td className="p-4">
                        {account.account_type}
                      </td>

                      <td className="p-4">
                        {formatINR(account.outstanding_balance)}
                      </td>

                      <td className="p-4">
                        {formatINR(account.sanctioned_amount)}
                      </td>

                      <td className="p-4">
                        {formatINR(account.credit_limit)}
                      </td>
                    </tr>
                  ))}
                </tbody>

              </table>

            </div>

          </section>
        )}

      </div>
    </main>
  );
}

export default App;
