
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AnalysisResult } from "../types/credit";

const API_URL = import.meta.env.VITE_API_BASE_URL;

interface Props {
  onAnalysisComplete: (data: AnalysisResult) => void;
}

const getScoreRating = (score: number | null | undefined) => {
  if (score == null || !Number.isFinite(score)) {
    return { label: "Not available", tone: "text-[#A6A096]", border: "border-white/15", fill: "bg-white/5" };
  }

  if (score > 800) {
    return { label: "Platinum", tone: "text-[#E5D8B8]", border: "border-[#D9C58F]/50", fill: "bg-[#D9C58F]/10" };
  }

  if (score >= 750) {
    return { label: "Gold", tone: "text-[#C6A66B]", border: "border-[#C6A66B]/50", fill: "bg-[#C6A66B]/10" };
  }

  if (score >= 700) {
    return { label: "Good", tone: "text-[#B8B09E]", border: "border-[#B8B09E]/40", fill: "bg-[#B8B09E]/10" };
  }

  return { label: "Decent", tone: "text-[#D1A17A]", border: "border-[#D1A17A]/40", fill: "bg-[#D1A17A]/10" };
};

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
    <main className="min-h-screen bg-[#090909] text-[#F2EBDD]">
      <div className="max-w-7xl mx-auto px-6 sm:px-10 py-8">

        {/* HEADER */}
        <header className="flex items-center justify-between border-b border-[#C6A66B]/20 pb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 border border-[#C6A66B] rounded-lg flex items-center justify-center">
              <span className="font-display text-2xl text-[#C6A66B]">C</span>
            </div>
            <div>
              <h1 className="font-display text-2xl tracking-wide">
                CREDIT<span className="text-[#C6A66B]">LENS</span>
              </h1>
              <p className="text-[9px] uppercase tracking-[0.3em] text-[#8E887D]">
                Intelligent Credit Analytics
              </p>
            </div>
          </div>

          <div className="hidden sm:block text-right">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#8E887D]">
              Private Financial Intelligence
            </p>
            <p className="text-xs text-[#C6A66B] mt-1">
              Your credit. In perspective.
            </p>
          </div>
        </header>

        {/* HERO */}
        <section className="relative grid lg:grid-cols-[1.35fr_0.65fr] gap-12 items-center py-16 sm:py-24">

          <div>
            <p className="text-[#C6A66B] text-xs uppercase tracking-[0.35em] mb-6">
              Understand your financial standing
            </p>

            <h2 className="font-display text-5xl sm:text-7xl leading-[1.05] tracking-tight">
              Your credit.
              <br />
              <span className="italic text-[#C6A66B]">
                Beyond the score.
              </span>
            </h2>

            <p className="text-[#A6A096] text-sm sm:text-base leading-7 max-w-xl mt-8">
              A comprehensive view of your credit profile, outstanding
              obligations and repayment commitments. Transform your
              credit report into meaningful financial insights.
            </p>

            <div className="flex flex-wrap gap-8 mt-10">
              <div>
                <p className="font-display text-3xl text-[#C6A66B]">
                  01
                </p>
                <p className="text-xs text-[#8E887D] mt-2">
                  Upload report
                </p>
              </div>
              <div className="w-px bg-[#3A352B]" />
              <div>
                <p className="font-display text-3xl text-[#C6A66B]">
                  02
                </p>
                <p className="text-xs text-[#8E887D] mt-2">
                  Analyse accounts
                </p>
              </div>
              <div className="w-px bg-[#3A352B]" />
              <div>
                <p className="font-display text-3xl text-[#C6A66B]">
                  03
                </p>
                <p className="text-xs text-[#8E887D] mt-2">
                  Explore insights
                </p>
              </div>
            </div>
          </div>

          {/* DECORATIVE BRAND PANEL */}
          <div className="hidden lg:flex justify-center">
            <div className="relative w-72 h-72 rounded-full border border-[#C6A66B]/20 flex items-center justify-center">
              <div className="absolute inset-5 rounded-full border border-[#C6A66B]/15" />
              <div className="absolute inset-10 rounded-full border border-[#C6A66B]/10" />
              <div className="text-center">
                <img
                  src="/favicon.png"
                  alt="CreditLens"
                  className="w-24 h-24 object-contain mx-auto"
                />
                <div className="w-12 h-px bg-[#C6A66B] mx-auto my-4" />
                <p className="text-[9px] tracking-[0.35em] uppercase text-[#A6A096]">
                  Credit Intelligence
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* UPLOAD SECTION */}
        <section className="grid lg:grid-cols-[0.85fr_1.15fr] gap-8">

          {/* INSTRUCTIONS */}
          <div className="relative isolate bg-[#141414] border border-[#302A20] rounded-xl p-8 overflow-hidden">

            {result && (
              <div className="absolute inset-0 z-20 flex items-center justify-center p-4 sm:p-6">
                <div className="absolute inset-0 bg-[#090909]/65 backdrop-blur-md" />
                <div className="relative w-full rounded-2xl border border-[#C6A66B]/45 bg-[#171612]/85 shadow-[0_20px_80px_rgba(0,0,0,0.6)] p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.25em] text-[#C6A66B]">
                        Credit analysis snapshot
                      </p>
                      <h3 className="font-display text-xl sm:text-2xl mt-2">
                        {result.profile?.consumer_name ?? "Credit profile"}
                      </h3>
                      <p className="text-xs text-[#A6A096] mt-1">
                        {result.profile?.bureau ?? "Bureau not reported"}
                        {result.profile?.date_gen ? ` · ${result.profile.date_gen}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#C6A66B]/30 bg-[#C6A66B]/10 px-3 py-1 text-[10px] uppercase tracking-wider text-[#C6A66B]">
                      Analysed
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-5">
                    <div className="rounded-xl border border-white/10 bg-black/30 p-4">
                      <p className="text-[9px] uppercase tracking-[0.2em] text-[#918B80]">
                        Credit score
                      </p>
                      <p className="font-display text-4xl text-[#F2EBDD] mt-2">
                        {result.profile?.credit_score ?? "N/A"}
                      </p>
                      <span className={`inline-flex mt-2 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${getScoreRating(result.profile?.credit_score).tone} ${getScoreRating(result.profile?.credit_score).border} ${getScoreRating(result.profile?.credit_score).fill}`}>
                        {getScoreRating(result.profile?.credit_score).label}
                      </span>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-black/30 p-4">
                      <p className="text-[9px] uppercase tracking-[0.2em] text-[#918B80]">
                        Accounts found
                      </p>
                      <p className="font-display text-4xl text-[#C6A66B] mt-2">
                        {result.accounts?.length ?? 0}
                      </p>
                      <p className="text-[10px] text-[#918B80] mt-3">
                        Across reported lenders
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                    <p className="text-[10px] text-[#918B80] truncate">
                      {result.filename}
                    </p>
                    <button
                      onClick={() => navigate("/analytics")}
                      className="shrink-0 text-xs font-semibold text-[#C6A66B] hover:text-[#E2C58B] transition"
                    >
                      View analytics →
                    </button>
                  </div>
                </div>
              </div>
            )}
            <p className="text-[#C6A66B] text-[10px] uppercase tracking-[0.3em]">
              Getting started
            </p>

            <h3 className="font-display text-3xl mt-4">
              Obtain your credit report
            </h3>

            <p className="text-sm text-[#918B80] leading-6 mt-3">
              Download your credit report in PDF format from a
              supported credit bureau or service provider.
            </p>

            <div className="space-y-7 mt-9">

              <div className="flex gap-5">
                <span className="font-display text-2xl text-[#C6A66B]">01</span>
                <div>
                  <p className="text-sm font-semibold">Visit your provider</p>
                  <p className="text-xs text-[#918B80] mt-1 leading-5">
                    Obtain your report from your credit bureau or
                    a third-party service.
                  </p>
                </div>
              </div>

              <div className="flex gap-5">
                <span className="font-display text-2xl text-[#C6A66B]">02</span>
                <div>
                  <p className="text-sm font-semibold">Download the PDF</p>
                  <p className="text-xs text-[#918B80] mt-1 leading-5">
                    Alternatively, visit UMANG, search for CIBIL
                    and select Know Your CIBIL Score.
                  </p>
                  <a
                    href="https://web.umang.gov.in/web_new/home"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-[#C6A66B] text-xs mt-2 hover:text-[#E2C58B]"
                  >
                    Visit UMANG ↗
                  </a>
                </div>
              </div>

              <div className="flex gap-5">
                <span className="font-display text-2xl text-[#C6A66B]">03</span>
                <div>
                  <p className="text-sm font-semibold">Upload for analysis</p>
                  <p className="text-xs text-[#918B80] mt-1 leading-5">
                    Select your downloaded PDF and begin your
                    credit analysis.
                  </p>
                </div>
              </div>

            </div>
          </div>

          {/* UPLOAD CARD */}
          <div className="bg-[#141414] border border-[#C6A66B]/40 rounded-xl p-8 sm:p-10 flex flex-col justify-center">

            <p className="text-[#C6A66B] text-[10px] uppercase tracking-[0.3em]">
              Credit report analysis
            </p>

            <h3 className="font-display text-4xl mt-4">
              Examine your financial profile.
            </h3>

            <p className="text-sm text-[#918B80] mt-3 leading-6">
              Upload your credit report to extract account information,
              understand EMI obligations and explore your overall
              credit exposure.
            </p>

            <label
              htmlFor="credit-report"
              className="mt-8 border border-dashed border-[#6C5936] rounded-xl p-8 text-center cursor-pointer hover:bg-[#C6A66B]/5 hover:border-[#C6A66B] transition"
            >
              <div className="text-3xl text-[#C6A66B] mb-4">↑</div>

              <p className="text-sm font-semibold">
                {file ? file.name : "Select your credit report"}
              </p>

              <p className="text-xs text-[#918B80] mt-2">
                {file
                  ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
                  : "PDF format only"}
              </p>

              <input
                id="credit-report"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.bmp,.webp,.gif"
                className="hidden"
                onChange={(e) =>
                  setFile(e.target.files?.[0] ?? null)
                }
              />
            </label>

            <button
              onClick={handleUpload}
              disabled={!file || loading}
              className="mt-6 w-full py-4 rounded-lg bg-[#C6A66B] text-[#090909] font-bold text-sm tracking-wide hover:bg-[#DFC28B] disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              {loading ? "ANALYSING REPORT..." : "ANALYSE CREDIT REPORT →"}
            </button>

            {error && (
              <p className="text-red-400 text-sm mt-4">{error}</p>
            )}

            {loading && (
              <p className="text-[#C6A66B] text-xs mt-4 text-center">
                Extracting and analysing your credit report...
              </p>
            )}

            <p className="text-[10px] text-[#716B61] mt-5 text-center">
              Please upload a valid PDF credit report.
            </p>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="border-t border-[#302A20] mt-16 pt-6 pb-4 flex flex-wrap justify-between gap-3">
          <p className="text-[10px] tracking-widest text-[#716B61] uppercase">
            CreditLens · Intelligent Credit Analytics
          </p>
          <p className="text-[10px] text-[#716B61]">
            Financial insights, presented with clarity.
          </p>
        </footer>

      </div>
    </main>
  );
}

export default UploadPage;