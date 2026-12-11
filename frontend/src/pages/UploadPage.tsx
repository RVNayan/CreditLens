
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AnalysisResult } from "../types/credit";

const API_URL = 'https://creditlens-api-rgvf.onrender.com';


interface Props {
  onAnalysisComplete: (data: AnalysisResult) => void;
}

function UploadPage({ onAnalysisComplete }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const handleUpload = async () => {
    if (!file) return;

    setLoading(true);
    setError("");
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${API_URL}/api/upload`, {
  method: "POST",
  body: formData,
});

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Analysis failed");
      }

      setResult(data);
      onAnalysisComplete(data);

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8">
      <div className="max-w-6xl mx-auto">

        <h1 className="text-3xl font-bold">CreditLens</h1>
        <p className="text-slate-400 mt-2">
          AI-powered credit report analysis
        </p>

        <section className="mt-10 bg-slate-900 border
                            border-slate-700 rounded-xl p-8">

          <h2 className="text-xl font-semibold">
            Upload Credit Report
          </h2>

          <input
            type="file"
            accept=".pdf,application/pdf"
            className="mt-6 block w-full text-sm text-slate-300
                       file:mr-4 file:py-3 file:px-5
                       file:border-0 file:rounded-lg
                       file:bg-emerald-600 file:text-white
                       file:font-semibold hover:file:bg-emerald-500"
            onChange={(e) =>
              setFile(e.target.files?.[0] ?? null)
            }
          />

          <button
            onClick={handleUpload}
            disabled={!file || loading}
            className="mt-6 px-6 py-3 rounded-lg
                       bg-emerald-600 hover:bg-emerald-500
                       disabled:opacity-50"
          >
            {loading ? "Analysing..." : "Analyse Report"}
          </button>

          {error && (
            <p className="text-red-400 mt-4">{error}</p>
          )}
        </section>

        {loading && (
          <p className="mt-6 text-emerald-400">
            Extracting and analysing your credit report...
          </p>
        )}

        {result && (
          <section className="mt-8 bg-slate-900 border
                              border-slate-700 rounded-xl p-6">

            <h2 className="text-xl font-semibold">
              Analysis Completed
            </h2>

            <p className="text-slate-400 mt-2">
              {result.filename} · {result.pages} pages
            </p>

            <p className="mt-4">
              {result.accounts.length} accounts extracted
            </p>

            <button
              onClick={() => navigate("/analytics")}
              className="mt-6 px-6 py-3 rounded-lg
                         bg-blue-600 hover:bg-blue-500"
            >
              View Analytics →
            </button>

          </section>
        )}
      </div>
    </main>
  );
}

export default UploadPage;
