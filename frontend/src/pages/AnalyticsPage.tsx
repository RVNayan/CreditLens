
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Info } from "lucide-react";
import React from "react"

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutDashboard,
  Menu,
  Table,
  Wallet,
} from "lucide-react";

import type { AnalysisResult } from "../types/credit";

interface Props {
  result: AnalysisResult;
}

type Section = "accounts" | "obligations" | "calendar";

const formatINR = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);



const formatDate = (value: string | null) => {
  if (!value) return "Not Reported";

  const [year, month, day] = value.split("-");

  if (!year || !month || !day) return value;

  return `${day}-${month}-${year}`;
};

// Add one month while preserving the day where possible.
// Example: 31 January -> 28 February.
const addOneMonth = (dateString: string): string | null => {
  const [year, month, day] = dateString.split("-").map(Number);

  if (!year || !month || !day) return null;

  const targetMonth = month; // JS months are zero-indexed here.
  const lastDay = new Date(year, targetMonth + 1, 0).getDate();
  const adjustedDay = Math.min(day, lastDay);

  const nextDate = new Date(year, targetMonth, adjustedDay);

  const y = nextDate.getFullYear();
  const m = String(nextDate.getMonth() + 1).padStart(2, "0");
  const d = String(nextDate.getDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
};

function AnalyticsPage({ result }: Props) {
  const navigate = useNavigate();

  const [activeSection, setActiveSection] =
    useState<Section>("accounts");

  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [showAllAccounts, setShowAllAccounts] =
    useState(false);

  const [selectedMonth, setSelectedMonth] =
    useState(new Date().getMonth());

  const [selectedYear, setSelectedYear] =
    useState(new Date().getFullYear());
  const [expandedLoan, setExpandedLoan] = useState<string | null>(null);  
  const accounts = result.accounts ?? [];


  const [lenderFilter, setLenderFilter] = useState("All");
  const [accountTypeFilter, setAccountTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  // Dynamic filter options and combined filtering for the accounts table.
  const lenders = [...new Set(accounts.map((a) => a.lender).filter(Boolean))].sort();
  const accountTypes = [...new Set(accounts.map((a) => a.account_type).filter(Boolean))].sort();
  const accountStatuses = [...new Set(
    accounts.map((a) => a.account_status ?? "Not Available")
  )].sort();

  const filteredAccounts = accounts.filter((account) =>
    (lenderFilter === "All" || account.lender === lenderFilter) &&
    (accountTypeFilter === "All" || account.account_type === accountTypeFilter) &&
    (statusFilter === "All" || (account.account_status ?? "Not Available") === statusFilter)
  );

  const displayedAccounts = filteredAccounts.slice(
    0,
    showAllAccounts ? filteredAccounts.length : 3
  );

  // -----------------------------
  // ACTIVE ACCOUNTS
  // -----------------------------

  const activeAccounts = accounts.filter((account) => {
    const status = account.account_status
      ?.trim()
      .toLowerCase();

    return (
      status === "active" ||
      status === "payment delayed"
    );
  });


  // Only include active accounts with a reported EMI
  const emiAccounts = activeAccounts.filter(
    (account) =>
      account.emi_amount !== null &&
      account.emi_amount > 0
  );

// Aggregate EMI amounts lender-wise
const bankEMIData = Object.values(
  emiAccounts.reduce<
      Record<string, { bank: string; emi: number; accounts: typeof emiAccounts }>
    >((groups, account) => {
      const bank = account.lender.trim();

      if (!groups[bank]) {
        groups[bank] = {
          bank,
          emi: 0,
          accounts: [],
        };
      }

      groups[bank].emi += account.emi_amount!;
      groups[bank].accounts.push(account);

      return groups;
    }, {})
  ).sort((a, b) => b.emi - a.emi);

  const chartColors = [
    "#C6A66B",
    "#8F7447",
    "#E0C58E",
    "#A69A82",
    "#6E6048",
    "#D5B77E",
    "#7C7568",
    "#B18B50",
  ];
  // Aggregate based on Loan Type
    const loanTypeEMIData = Object.values(
    emiAccounts.reduce((acc, account) => {
      const loanType = account.account_type?.trim() || "Other";

      if (!acc[loanType]) {
        acc[loanType] = {
          loanType,
          emi: 0,
        };
      }

      acc[loanType].emi += account.emi_amount ?? 0;

      return acc;
    }, {} as Record<string, { loanType: string; emi: number }>)
  );
  // Selected bank for interactive chart filtering
  const [selectedBank, setSelectedBank] = useState<string | null>(null);

  const selectedBankData = bankEMIData.find(
    (item) => item.bank === selectedBank
  );
  // -----------------------------
  // EMI SUMMARY
  // -----------------------------




  // -----------------------------
  // ESTIMATED EMI DATES
  // -----------------------------

// -----------------------------
// EMI CALENDAR EVENTS
// -----------------------------

  const emiCalendarEvents = activeAccounts.flatMap(
    (account, index) => {
      const isMonthly =
        account.payment_frequency?.trim().toLowerCase() === "monthly";

      if (
        !isMonthly ||
        account.emi_amount === null ||
        account.emi_amount <= 0 ||
        !account.last_payment_date
      ) {
        return [];
      }

      const base = {
        lender: account.lender,
        account_type: account.account_type,
        amount: account.emi_amount,
        last_payment_date: account.last_payment_date,
      };

      const nextDate = addOneMonth(account.last_payment_date);

      return [
        {
          id: `${account.account_number ?? `${account.lender}-${index}`}-paid`,
          ...base,
          event_date: account.last_payment_date,
          event_type: "paid" as const,
        },
        ...(nextDate
          ? [{
              id: `${account.account_number ?? `${account.lender}-${index}`}-estimated`,
              ...base,
              event_date: nextDate,
              event_type: "estimated" as const,
            }]
          : []),
      ];
    }
  );

  // -----------------------------
  // CSV DOWNLOAD
  // -----------------------------

  const downloadCSV = () => {
    const headers = [
      "Lender",
      "Account Number",
      "Account Type",
      "Account Status",
      "Outstanding Balance",
      "Sanctioned Amount",
      "Credit Limit",
      "Overdue Amount",
      "EMI Amount",
      "Last Payment Date",
      "Date Opened",
      "Estimated Next EMI Date",
    ];

    const rows = accounts.map((account) => {
      const isMonthly =
        account.payment_frequency?.trim().toLowerCase() ===
        "monthly";

      const estimatedDate =
        isMonthly &&
        account.emi_amount !== null &&
        account.last_payment_date
          ? addOneMonth(account.last_payment_date) ?? ""
          : "";

      return [
        account.lender,
        account.account_number ?? "",
        account.account_type,
        account.account_status ?? "",
        account.outstanding_balance ?? "",
        account.sanctioned_amount ?? "",
        account.credit_limit ?? "",
        account.overdue_amount ?? "",
        account.emi_amount ?? "",
        account.last_payment_date ?? "",
        account.date_opened ?? "",
        estimatedDate,
      ];
    });

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) =>
            `"${String(value).replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "creditlens_accounts.csv";
    link.click();

    URL.revokeObjectURL(url);
  };

  // -----------------------------
  // CALENDAR
  // -----------------------------

  const today = new Date();

  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  const firstDay = new Date(
    selectedYear,
    selectedMonth,
    1
  ).getDay();

  const daysInMonth = new Date(
    selectedYear,
    selectedMonth + 1,
    0
  ).getDate();

  // Monday-first calendar
  const calendarDays = [
    ...Array((firstDay + 6) % 7).fill(null),
    ...Array.from(
      { length: daysInMonth },
      (_, index) => index + 1
    ),
  ];

  const getDateString = (day: number) =>
    `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const getEMIsForDay = (day: number) => {
    const dateString = getDateString(day);

    return emiCalendarEvents.filter(
      (emi) => emi.event_date === dateString
    );
  };

  const changeMonth = (direction: number) => {
    const date = new Date(
      selectedYear,
      selectedMonth + direction,
      1
    );

    setSelectedMonth(date.getMonth());
    setSelectedYear(date.getFullYear());
  };

  const monthName = new Date(
    selectedYear,
    selectedMonth
  ).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const selectedMonthEMIs = emiCalendarEvents.filter(
  (emi) =>
      emi.event_date.startsWith(
        `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`
      )
  );

  const monthTotal = selectedMonthEMIs.reduce(
    (sum, emi) => sum + emi.amount,
    0
  );

  const paidEvents = selectedMonthEMIs.filter(
    (emi) => emi.event_type === "paid"
  );

  const estimatedEvents = selectedMonthEMIs.filter(
    (emi) => emi.event_type === "estimated"
  );
  //EMI ESTIMATION

  
  // -----------------------------
  // NAVIGATION
  // -----------------------------

  const sectionItems = [
    {
      id: "accounts" as Section,
      label: "Loan Accounts",
      icon: Table,
    },
    {
      id: "obligations" as Section,
      label: "EMI Obligations",
      icon: Wallet,
    },
    {
      id: "calendar" as Section,
      label: "EMI Calendar",
      icon: CalendarDays,
    },
  ];

  // -----------------------------
  // RENDER
  // -----------------------------

  return (
    <div className="min-h-screen bg-[#090909] text-[#F2EBDD] flex">

      {/* SIDEBAR */}

      <aside
        className={`${
          sidebarOpen ? "w-64" : "w-20"
        } shrink-0 bg-[#141414] border-r border-[#302A20]
           transition-all duration-300 p-4 flex flex-col`}
      >
        <div className="flex items-center justify-between mb-10">

          {sidebarOpen && (
            <h1 className="text-xl font-bold tracking-wide text-[#C6A66B]">
              CreditLens
            </h1>
          )}

          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg hover:bg-[#211E18]"
            aria-label="Toggle sidebar"
          >
            <Menu size={20} />
          </button>

        </div>

        {sidebarOpen && (
          <p className="text-xs uppercase tracking-wider
                        text-[#8E887D] mb-4">
            Analytics
          </p>
        )}

        <nav className="space-y-2">

          {sectionItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;

            return (
              <button
                key={item.id}
                onClick={() => setActiveSection(item.id)}
                title={!sidebarOpen ? item.label : undefined}
                className={`w-full flex items-center gap-3
                  rounded-lg px-3 py-3 text-sm transition
                  ${
                    active
                      ? "bg-[#C6A66B]/10 text-[#C6A66B] border border-[#C6A66B]/25"
                      : "text-[#A6A096] hover:bg-[#211E18] hover:text-[#F2EBDD]"
                  }`}
              >
                <Icon size={20} />

                {sidebarOpen && (
                  <span>{item.label}</span>
                )}
              </button>
            );
          })}

        </nav>

        <div className="mt-auto">
          <button
            onClick={() => navigate("/")}
            className="w-full flex items-center gap-3
                       rounded-lg px-3 py-3 text-sm
                       text-[#A6A096] hover:bg-[#211E18]"
          >
            <LayoutDashboard size={20} />
            {sidebarOpen && "Upload another report"}
          </button>
        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="flex-1 min-w-0 p-5 md:p-8">

        <header className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight">
            {
              sectionItems.find(
                (item) => item.id === activeSection
              )?.label
            }
          </h2>

          <p className="text-sm text-[#A6A096] mt-1">
            {result.filename} · {result.pages} pages
          </p>
        </header>

        {/* ACCOUNTS SECTION */}

        {activeSection === "accounts" && (
          <section className="bg-[#141414] border
                              border-[#302A20] rounded-xl">

            <div className="p-5 flex flex-wrap justify-between
                            items-center gap-3">

              <div>
                <h3 className="font-semibold text-lg tracking-tight">
                  Extracted Loan Accounts
                </h3>

                <p className="text-sm text-[#A6A096] mt-1">
                  {accounts.length} accounts identified
                </p>
              </div>

              <div className="flex gap-2">

                <button
                  onClick={downloadCSV}
                  className="flex items-center gap-2 px-4 py-2
                             rounded-lg bg-[#C6A66B] text-[#090909] font-semibold
                             hover:bg-[#DFC28B] text-sm transition"
                >
                  <Download size={16} />
                  Download CSV
                </button>

                <button
                  onClick={() =>
                    setShowAllAccounts(!showAllAccounts)
                  }
                  className="flex items-center gap-2 px-4 py-2
                             rounded-lg bg-[#211E18]
                             hover:bg-[#302A20] text-sm"
                >
                  {showAllAccounts ? "Show Less" : "Show All"}

                  <ChevronDown
                    size={16}
                    className={
                      showAllAccounts ? "rotate-180" : ""
                    }
                  />
                </button>

              </div>
            </div>

                      

            {/* Account filters */}
            <div className="px-5 pb-5">
              <div className="flex flex-wrap items-end gap-3">

                <div className="flex-1 min-w-[160px]">
                  <label className="block text-xs text-[#A6A096] mb-2">Lender</label>
                  <select
                    value={lenderFilter}
                    onChange={(e) => {
                      setLenderFilter(e.target.value);
                      setExpandedLoan(null);
                      setShowAllAccounts(false);
                    }}
                    className="w-full bg-[#211E18] border border-[#302A20] rounded-lg px-3 py-2.5 text-sm text-[#F2EBDD] outline-none focus:border-[#C6A66B]"
                  >
                    <option value="All">All Lenders</option>
                    {lenders.map((lender) => (
                      <option key={lender} value={lender}>{lender}</option>
                    ))}
                  </select>
                </div>

                <div className="flex-1 min-w-[160px]">
                  <label className="block text-xs text-[#A6A096] mb-2">Account Type</label>
                  <select
                    value={accountTypeFilter}
                    onChange={(e) => {
                      setAccountTypeFilter(e.target.value);
                      setExpandedLoan(null);
                      setShowAllAccounts(false);
                    }}
                    className="w-full bg-[#211E18] border border-[#302A20] rounded-lg px-3 py-2.5 text-sm text-[#F2EBDD] outline-none focus:border-[#C6A66B]"
                  >
                    <option value="All">All Account Types</option>
                    {accountTypes.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>

                <div className="flex-1 min-w-[150px]">
                  <label className="block text-xs text-[#A6A096] mb-2">Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setExpandedLoan(null);
                      setShowAllAccounts(false);
                    }}
                    className="w-full bg-[#211E18] border border-[#302A20] rounded-lg px-3 py-2.5 text-sm text-[#F2EBDD] outline-none focus:border-[#C6A66B]"
                  >
                    <option value="All">All Statuses</option>
                    {accountStatuses.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={() => {
                    setLenderFilter("All");
                    setAccountTypeFilter("All");
                    setStatusFilter("All");
                    setExpandedLoan(null);
                    setShowAllAccounts(false);
                  }}
                  className="px-4 py-2.5 rounded-lg bg-[#302A20] hover:bg-[#403829] text-sm text-[#C6A66B] transition"
                >
                  Reset
                </button>
              </div>

              <p className="text-xs text-[#8E887D] mt-3">
                Showing {filteredAccounts.length} of {accounts.length} accounts
              </p>
            </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">

              <thead className="bg-[#211E18] text-[#C6A66B] uppercase tracking-wider text-xs">
                <tr>
                  <th className="p-4">Lender</th>
                  <th className="p-4">Account Type</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Outstanding</th>
                  <th className="p-4">EMI</th>
                  <th className="p-4">Last Payment</th>
                </tr>
              </thead>

              <tbody>
                {displayedAccounts
                  .map((account, index) => {

                    const originalIndex = accounts.indexOf(account);
                    const accountKey = account.account_number ?? `${account.lender}-${account.account_type}-${originalIndex}`;
                    const isExpanded = expandedLoan === accountKey;

                    const sanctioned = account.sanctioned_amount ?? 0;
                    const outstanding = account.outstanding_balance ?? 0;

                    const hasAmounts =
                      account.sanctioned_amount !== null &&
                      account.outstanding_balance !== null &&
                      sanctioned > 0;

                    // This is an indicative difference, not verified principal repaid.
                    const impliedReduction = hasAmounts
                      ? Math.max(0, sanctioned - outstanding)
                      : 0;

                    const outstandingPercent = hasAmounts
                      ? Math.min(100, Math.max(0, outstanding / sanctioned * 100))
                      : 0;

                    const reductionPercent = hasAmounts
                      ? Math.min(100, Math.max(0, impliedReduction / sanctioned * 100))
                      : 0;

                    return (
                      <React.Fragment key={accountKey}>

                        {/* Main account row */}
                        <tr
                          onClick={() =>
                            setExpandedLoan(isExpanded ? null : accountKey)
                          }
                          className={`border-t border-[#302A20]
                            cursor-pointer transition
                            ${isExpanded
                              ? "bg-[#211E18]"
                              : "hover:bg-[#1B1A17]"
                            }`}
                        >

                          <td className="p-4 font-medium">
                            <div className="flex items-center gap-2">
                              <span>{account.lender}</span>
                              <Info size={14} className="text-[#C6A66B]" />
                              <ChevronDown
                                size={14}
                                className={`text-[#8E887D] transition-transform
                                  ${isExpanded ? "rotate-180" : ""}`}
                              />
                            </div>
                          </td>

                          <td className="p-4">
                            {account.account_type}
                          </td>

                          <td className="p-4">
                            {account.account_status ?? "Not Available"}
                          </td>

                          <td className="p-4 whitespace-nowrap">
                            {account.outstanding_balance === null
                              ? "Not Available"
                              : formatINR(account.outstanding_balance)}
                          </td>

                          <td className="p-4 whitespace-nowrap">
                            {account.emi_amount === null
                              ? "Not Reported"
                              : formatINR(account.emi_amount)}
                          </td>

                          <td className="p-4 whitespace-nowrap">
                            {formatDate(account.last_payment_date)}
                          </td>

                        </tr>

                        {/* Full-width expanded details */}
                        {isExpanded && (
                          <tr className="bg-[#191714]">
                            <td colSpan={6} className="p-0">

                              <div className="p-5 md:p-6 border-y border-[#6C5936]">

                                {/* Header */}
                                <div className="flex flex-wrap justify-between
                                                items-start gap-3 mb-6">

                                  <div>
                                    <h3 className="text-lg font-semibold text-[#F2EBDD]">
                                      {account.lender}
                                    </h3>
                                    <p className="text-xs text-[#A6A096] mt-1">
                                      {account.account_type} · Individual Loan Analysis
                                    </p>
                                  </div>

                                  <button
                                    onClick={() => setExpandedLoan(null)}
                                    className="text-xs text-[#C6A66B] hover:text-white"
                                  >
                                    Close Details ✕
                                  </button>

                                </div>

                                {/* Loan metrics */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">

                                  <div className="bg-[#211E18] rounded-xl p-4">
                                    <p className="text-xs text-[#A6A096]">
                                      Sanctioned Amount
                                    </p>
                                    <p className="text-lg font-semibold mt-2">
                                      {account.sanctioned_amount === null
                                        ? "Not Reported"
                                        : formatINR(account.sanctioned_amount)}
                                    </p>
                                  </div>

                                  <div className="bg-[#211E18] rounded-xl p-4">
                                    <p className="text-xs text-[#A6A096]">
                                      Outstanding Balance
                                    </p>
                                    <p className="text-lg font-semibold text-[#E6A06B] mt-2">
                                      {account.outstanding_balance === null
                                        ? "Not Reported"
                                        : formatINR(account.outstanding_balance)}
                                    </p>
                                  </div>

                                  <div className="bg-[#211E18] rounded-xl p-4">
                                    <p className="text-xs text-[#A6A096]">
                                      Monthly EMI
                                    </p>
                                    <p className="text-lg font-semibold mt-2">
                                      {account.emi_amount === null
                                        ? "Not Reported"
                                        : formatINR(account.emi_amount)}
                                    </p>
                                  </div>

                                  <div className="bg-[#211E18] rounded-xl p-4">
                                    <p className="text-xs text-[#A6A096]">
                                      Overdue Amount
                                    </p>
                                    <p className={`text-lg font-semibold mt-2 ${
                                      (account.overdue_amount ?? 0) > 0
                                        ? "text-red-400"
                                        : "text-green-400"
                                    }`}>
                                      {account.overdue_amount === null
                                        ? "Not Reported"
                                        : formatINR(account.overdue_amount)}
                                    </p>
                                  </div>

                                </div>

                                {/* Repayment position */}
                                <div className="bg-[#211E18] rounded-xl p-4 md:p-5 mb-6">

                                  <h4 className="font-semibold mb-1">
                                    Loan Balance Position
                                  </h4>

                                  <p className="text-xs text-[#A6A096] mb-5">
                                    Comparison of reported outstanding balance against sanctioned amount.
                                  </p>

                                  {hasAmounts ? (
                                    <>
                                      <div className="flex flex-wrap justify-between gap-2 text-xs mb-2">

                                        <span className="text-green-400">
                                          Implied reduction: {formatINR(impliedReduction)}
                                          {" "}({reductionPercent.toFixed(1)}%)
                                        </span>

                                        <span className="text-red-400">
                                          Outstanding: {formatINR(outstanding)}
                                          {" "}({outstandingPercent.toFixed(1)}%)
                                        </span>

                                      </div>

                                      <div className="h-4 flex rounded-full overflow-hidden bg-[#302A20]">

                                        <div
                                          className="bg-green-500 transition-all"
                                          style={{ width: `${reductionPercent}%` }}
                                        />

                                        <div
                                          className="bg-red-500 transition-all"
                                          style={{ width: `${outstandingPercent}%` }}
                                        />

                                      </div>

                                      <div className="flex justify-between mt-3 text-xs text-[#A6A096]">
                                        <span>Sanctioned: {formatINR(sanctioned)}</span>
                                        <span>100%</span>
                                      </div>

                                      <p className="text-[11px] text-[#8E887D] mt-4">
                                        Green represents the difference between sanctioned
                                        and outstanding amounts. It is not verified
                                        cumulative principal repayment. Red represents
                                        the reported outstanding balance, not necessarily
                                        overdue instalments.
                                      </p>
                                    </>
                                  ) : (
                                    <p className="text-sm text-[#A6A096]">
                                      Insufficient reported amounts to calculate the balance position.
                                    </p>
                                  )}

                                </div>

                                {/* Additional loan details */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                                  <div className="bg-[#211E18] rounded-xl p-4">

                                    <h4 className="font-semibold text-[#C6A66B] mb-4">
                                      Account Information
                                    </h4>

                                    <div className="space-y-3 text-sm">

                                      <div className="flex justify-between gap-3">
                                        <span className="text-[#A6A096]">Date Opened</span>
                                        <span>{formatDate(account.date_opened)}</span>
                                      </div>

                                      <div className="flex justify-between gap-3">
                                        <span className="text-[#A6A096]">Date Closed</span>
                                        <span>{formatDate(account.date_closed)}</span>
                                      </div>

                                      <div className="flex justify-between gap-3">
                                        <span className="text-[#A6A096]">Payment Frequency</span>
                                        <span>{account.payment_frequency ?? "Not Reported"}</span>
                                      </div>

                                      <div className="flex justify-between gap-3">
                                        <span className="text-[#A6A096]">Account Status</span>
                                        <span>{account.account_status ?? "Not Reported"}</span>
                                      </div>

                                    </div>
                                  </div>

                                  <div className="bg-[#211E18] rounded-xl p-4">

                                    <h4 className="font-semibold text-[#C6A66B] mb-4">
                                      Repayment & Interest Information
                                    </h4>

                                    <div className="space-y-3 text-sm">

                                      <div className="flex justify-between gap-3">
                                        <span className="text-[#A6A096]">Last Payment Date</span>
                                        <span>{formatDate(account.last_payment_date)}</span>
                                      </div>

                                      <div className="flex justify-between gap-3">
                                        <span className="text-[#A6A096]">Overdue Amount</span>
                                        <span>
                                          {account.overdue_amount === null
                                            ? "Not Reported"
                                            : formatINR(account.overdue_amount)}
                                        </span>
                                      </div>

                                      <div className="flex justify-between gap-3">
                                        <span className="text-[#A6A096]">Estimated ROI</span>
                                        <span className="text-[#E6C58C]">
                                          Not Available
                                        </span>
                                      </div>

                                      <p className="text-[11px] text-[#8E887D] pt-2">
                                        ROI requires a reported interest rate or sufficient
                                        repayment and tenure information. It cannot be
                                        reliably calculated from the current fields.
                                      </p>

                                    </div>
                                  </div>

                                </div>

                              </div>
                            </td>
                          </tr>
                        )}

                      </React.Fragment>
                    );
                  })}
              </tbody>

            </table>

            {filteredAccounts.length === 0 && (
              <p className="p-6 text-[#A6A096] text-center">
                No accounts match the selected filters.
              </p>
            )}

          </div>


            {!showAllAccounts && filteredAccounts.length > 3 && (
              <p className="p-4 text-xs text-[#8E887D]">
                Showing 3 of {filteredAccounts.length} matching accounts.
              </p>
            )}

          </section>
        )}

        {/* EMI OBLIGATIONS SECTION */}

        
{/* EMI OBLIGATIONS SECTION */}

{activeSection === "obligations" && (
  <section className="space-y-6">

    <div>
      <h3 className="text-lg font-semibold tracking-tight">
        Monthly EMI Obligations
      </h3>

      <p className="text-sm text-[#A6A096] mt-1">
        Distribution of reported EMI amounts across active lenders
      </p>
    </div>

    {/* SUMMARY CARDS */}

    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

      <div className="bg-[#141414] border border-[#302A20] rounded-xl p-6">
        <p className="text-sm text-[#A6A096]">
          Total Monthly EMI
        </p>

        <h3 className="text-2xl font-semibold tabular-nums text-[#C6A66B] mt-3">
          {formatINR(
            emiAccounts.reduce(
              (sum, account) => sum + (account.emi_amount ?? 0),
              0
            )
          )}
        </h3>
      </div>

      <div className="bg-[#141414] border border-[#302A20] rounded-xl p-6">
        <p className="text-sm text-[#A6A096]">
          Active Lenders
        </p>

        <h3 className="text-2xl font-semibold tabular-nums text-[#C6A66B] mt-3">
          {bankEMIData.length}
        </h3>
      </div>

      <div className="bg-[#141414] border border-[#302A20] rounded-xl p-6">
        <p className="text-sm text-[#A6A096]">
          Accounts with EMI Reported
        </p>

        <h3 className="text-2xl font-semibold tabular-nums text-[#C6A66B] mt-3">
          {emiAccounts.length}
        </h3>
      </div>

    </div>

    {/* CHARTS */}

    {bankEMIData.length > 0 ? (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* BANK-WISE DONUT CHART */}

        <div className="bg-[#141414] border border-[#302A20] rounded-xl p-5">

        <div className="mb-4">
          <h3 className="font-semibold">
            Loan Type-wise EMI Distribution
          </h3>

          <p className="text-xs text-[#A6A096] mt-1">
            Share of total reported monthly EMI across all banks
          </p>
        </div>

        <div className="h-80">

          <ResponsiveContainer width="100%" height="100%">
            <PieChart>

              <Pie
                data={loanTypeEMIData}
                dataKey="emi"
                nameKey="loanType"
                cx="50%"
                cy="50%"
                innerRadius={75}
                outerRadius={110}
                paddingAngle={3}
                style={{ outline: "none" }}
              >

                {loanTypeEMIData.map((entry, index) => (
                  <Cell
                    key={entry.loanType}
                    fill={chartColors[index % chartColors.length]}
                  />
                ))}

              </Pie>

              <Tooltip
                formatter={(value) => formatINR(Number(value))}
                contentStyle={{
                  backgroundColor: "#141414",
                  border: "1px solid #6C5936",
                  borderRadius: "8px",
                  color: "#F2EBDD",
                }}
              />

              <Legend
                verticalAlign="bottom"
                wrapperStyle={{ fontSize: "12px" }}
              />

            </PieChart>
          </ResponsiveContainer>

        </div>
      </div>
        {/* BANK-WISE BAR CHART */}

        <div className="bg-[#141414] border border-[#302A20] rounded-xl p-5">

          <div className="mb-4">
            <h3 className="font-semibold">
              EMI Amount by Bank
            </h3>

            <p className="text-xs text-[#A6A096] mt-1">
              Compare monthly EMI commitments across lenders
            </p>
          </div>

          <div
            className="w-full"
            style={{
              height: Math.max(320, bankEMIData.length * 65),
            }}
          >

            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={bankEMIData}
                layout="vertical"
                margin={{
                  top: 5,
                  right: 25,
                  left: 15,
                  bottom: 5,
                }}
              >

                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#393329"
                  horizontal={false}
                />

                <XAxis
                  type="number"
                  stroke="#A6A096"
                  tickFormatter={(value) =>
                    `₹${(Number(value) / 1000).toFixed(0)}k`
                  }
                  fontSize={11}
                />

                <YAxis
                  type="category"
                  dataKey="bank"
                  stroke="#A6A096"
                  width={110}
                  fontSize={11}
                />

                <Tooltip
                  formatter={(value) => formatINR(Number(value))}
                  contentStyle={{
                    backgroundColor: "#141414",
                    border: "1px solid #6C5936",
                    borderRadius: "8px",
                    color: "#F2EBDD",
                  }}
                />

                <Bar
                  dataKey="emi"
                  name="Monthly EMI"
                  radius={[0, 6, 6, 0]}
                  barSize={28}
                  onClick={(_, index) => {
                  const bank = bankEMIData[index]?.bank;

                  if (bank) {
                    setSelectedBank(
                      bank === selectedBank ? null : bank
                    );
                  }
                }}
                  style={{ cursor: "pointer" }}
                >

                  {bankEMIData.map((entry, index) => (
                    <Cell
                      key={entry.bank}
                      fill={chartColors[index % chartColors.length]}
                      opacity={
                        selectedBank && selectedBank !== entry.bank
                          ? 0.35
                          : 1
                      }
                    />
                  ))}

                </Bar>

              </BarChart>
            </ResponsiveContainer>

          </div>
        </div>

      </div>
    ) : (
      <div className="bg-[#141414] border border-[#302A20] rounded-xl p-8 text-center">
        <p className="text-[#A6A096]">
          No active accounts with reported EMI amounts were found.
        </p>
      </div>
    )}

    {/* INTERACTIVE BANK DETAILS */}

    {selectedBankData && (
      <div className="bg-[#141414] border border-[#C6A66B]/40 rounded-xl p-5">

        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">

          <div>
            <h3 className="text-lg font-semibold tracking-tight">
              {selectedBankData.bank}
            </h3>

            <p className="text-sm text-[#A6A096] mt-1">
              {selectedBankData.accounts.length} account(s) contributing to this EMI
            </p>
          </div>

          <button
            onClick={() => setSelectedBank(null)}
            className="text-sm text-[#C6A66B] hover:text-[#DFC28B]"
          >
            Clear selection
          </button>

        </div>

        <div className="text-sm mb-5">
          Total monthly EMI:
          <span className="font-semibold text-[#C6A66B] ml-2">
            {formatINR(selectedBankData.emi)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">

            <thead className="bg-[#211E18] text-[#C6A66B] uppercase tracking-wider text-xs">
              <tr>
                <th className="p-3">Account Type</th>
                <th className="p-3">Account Number</th>
                <th className="p-3">EMI Amount</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>

            <tbody>
              {selectedBankData.accounts.map((account, index) => (
                <tr
                  key={account.account_number ?? index}
                  className="border-t border-[#302A20] hover:bg-[#C6A66B]/5 transition-colors"
                >
                  <td className="p-3">
                    {account.account_type}
                  </td>

                  <td className="p-3">
                    {account.account_number ?? "Not Available"}
                  </td>

                  <td className="p-3 font-medium">
                    {formatINR(account.emi_amount ?? 0)}
                  </td>

                  <td className="p-3">
                    {account.account_status}
                  </td>
                </tr>
              ))}
            </tbody>

          </table>
        </div>

      </div>
    )}

    <p className="text-xs text-[#8E887D]">
      EMI values are based on the amounts reported in the credit report.
      Accounts without a reported EMI and closed accounts are excluded.
    </p>

  </section>
)}

        {/* EMI CALENDAR SECTION */}

        {activeSection === "calendar" && (
          <section className="space-y-6">

            <div className="bg-[#141414] border border-[#302A20]
                            rounded-xl p-5 md:p-7">

              {/* CALENDAR HEADER */}

              <div className="flex flex-wrap items-center
                              justify-between gap-3 mb-6">

                <div>
                  <h3 className="text-lg font-semibold tracking-tight">
                    Estimated EMI Debit Calendar
                  </h3>

                  <p className="text-sm text-[#A6A096] mt-1">
                    {monthName}
                  </p>
                </div>

                <div className="flex items-center gap-2">

                  <button
                    onClick={() => changeMonth(-1)}
                    className="p-2 rounded-lg bg-[#211E18]
                               hover:bg-[#302A20]"
                    aria-label="Previous month"
                  >
                    <ChevronLeft size={18} />
                  </button>

                  <button
                    onClick={() => {
                      setSelectedMonth(today.getMonth());
                      setSelectedYear(today.getFullYear());
                    }}
                    className="px-3 py-2 rounded-lg bg-[#211E18]
                               text-sm"
                  >
                    Today
                  </button>

                  <button
                    onClick={() => changeMonth(1)}
                    className="p-2 rounded-lg bg-[#211E18]
                               hover:bg-[#302A20]"
                    aria-label="Next month"
                  >
                    <ChevronRight size={18} />
                  </button>

                </div>

              </div>

              {/* ESTIMATE NOTICE */}

              <div className="rounded-lg bg-[#211E18] p-4 mb-6">
                <p className="text-sm text-[#D7D0C2]">
                  Estimated dates are calculated by adding one
                  month to the last reported payment date.
                  Actual debit dates may differ.
                </p>
              </div>

              {/* MONTH SUMMARY */}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">

              <div className="bg-[#1C1A16] rounded-lg p-4">
                <p className="text-sm text-[#A6A096]">Reported Payments</p>
                <p className="text-xl font-semibold mt-2">
                  {paidEvents.length}
                </p>
              </div>

              <div className="bg-[#1C1A16] rounded-lg p-4">
                <p className="text-sm text-[#A6A096]">Estimated EMI Events</p>
                <p className="text-xl font-semibold mt-2">
                  {estimatedEvents.length}
                </p>
              </div>

              <div className="bg-[#1C1A16] rounded-lg p-4">
                <p className="text-sm text-[#A6A096]">Combined EMI Amount</p>
                <p className="text-xl font-semibold mt-2">
                  {formatINR(monthTotal)}
                </p>
              </div>

            </div>

              {/* LEGEND */}

              <div className="flex flex-wrap gap-5 mb-6 text-sm">

              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#6E9B75]" />
                <span className="text-[#D7D0C2]">Last reported payment</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#C6A66B]" />
                <span className="text-[#D7D0C2]">Upcoming EMI estimate</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#E0C58E]" />
                <span className="text-[#D7D0C2]">Today</span>
              </div>

            </div>

              {/* WEEKDAY HEADERS */}

              <div className="grid grid-cols-7 gap-2 mb-2">

                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
                  .map((day) => (
                    <div
                      key={day}
                      className="text-center text-xs
                                 text-[#8E887D] py-2"
                    >
                      {day}
                    </div>
                  ))}

              </div>

              {/* CALENDAR GRID */}

              <div className="grid grid-cols-7 gap-2">

                {calendarDays.map((day, index) => {

                  if (!day) {
                    return (
                      <div
                        key={`empty-${index}`}
                        className="min-h-20 md:min-h-28"
                      />
                    );
                  }

                  const dateString = getDateString(day);
                  const dayEMIs = getEMIsForDay(day);

                  const isToday = dateString === todayString;

                  // const dateObject = new Date(
                  //   selectedYear,
                  //   selectedMonth,
                  //   day
                  // );

                  // const todayObject = new Date(
                  //   today.getFullYear(),
                  //   today.getMonth(),
                  //   today.getDate()
                  // );

                  // const isPast = dateObject < todayObject;

                  let dayColor = "bg-[#1B1A17]";

                  const hasPaid = dayEMIs.some(
                    (emi) => emi.event_type === "paid"
                  );

                  const hasEstimated = dayEMIs.some(
                    (emi) => emi.event_type === "estimated"
                  );

                  if (dayEMIs.length > 0) {
                    if (isToday) {
                      dayColor = "bg-[#E0C58E]/10 border-[#E0C58E]";
                    } else if (hasPaid && hasEstimated) {
                      dayColor = "bg-[#292722] border-[#8F7447]";
                    } else if (hasPaid) {
                      dayColor = "bg-[#6E9B75]/10 border-[#6E9B75]/60";
                    } else if (hasEstimated) {
                      dayColor = "bg-[#C6A66B]/10 border-[#C6A66B]/60";
                    }
                  }
                  

                  return (
                    <div
                      key={day}
                      className={`min-h-20 md:min-h-28
                        rounded-lg border border-[#302A20]
                        p-2 ${dayColor}`}
                    >

                      <div className="flex items-center justify-between">

                        <span className="text-sm font-medium">
                          {day}
                        </span>

                        {isToday && (
                          <span className="text-[9px] text-[#E0C58E]">
                            TODAY
                          </span>
                        )}

                      </div>

                      {dayEMIs.length > 0 && (
                        <div className="mt-2 space-y-1">

                          {dayEMIs.slice(0, 2).map((emi) => {

                            const eventColor =
                              emi.event_type === "paid"
                                ? "bg-[#6E9B75]/15 text-[#8FC99A]"
                                : "bg-[#C6A66B]/15 text-[#E0C58E]";

                            return (
                              <div
                              key={emi.id}
                              title={`${emi.lender}: ${formatINR(emi.amount)} - ${
                                emi.event_type === "paid"
                                  ? "Last reported payment"
                                  : "Estimated next EMI"
                              }`}
                              className={`rounded px-1 py-1 text-[9px] md:text-xs truncate ${eventColor}`}
                            >
                              {emi.lender}
                              <br />
                              {emi.event_type === "paid" ? "PAID" : "EST."} · {formatINR(emi.amount)}
                            </div>
                            );
                          })}

                          {dayEMIs.length > 2 && (
                            <p className="text-[10px] text-[#A6A096]">
                              +{dayEMIs.length - 2} more
                            </p>
                          )}

                        </div>
                      )}

                    </div>
                  );
                })}

              </div>

              {/* EMPTY STATE */}

              {emiCalendarEvents.length === 0 && (
                <div className="mt-6 rounded-lg bg-[#1B1A17]
                                p-6 text-center">

                  <CalendarDays
                    size={30}
                    className="mx-auto text-[#8E887D] mb-3"
                  />

                  <p className="font-medium">
                    No estimated EMI dates available
                  </p>

                  <p className="text-sm text-[#A6A096] mt-2">
                    Accounts need a reported EMI amount,
                    monthly payment frequency and last payment
                    date to appear in this calendar.
                  </p>

                </div>
              )}

            </div>

            {/* SELECTED MONTH EMI DETAILS */}

            <div className="bg-[#141414] border border-[#302A20]
                            rounded-xl p-5">

              <h3 className="font-semibold text-lg tracking-tight mb-4">
                EMI Activity – {monthName}
              </h3>

              {selectedMonthEMIs.length > 0 ? (

                <div className="overflow-x-auto">

                  <table className="w-full text-sm text-left">

                    <thead className="bg-[#211E18] text-[#C6A66B] uppercase tracking-wider text-xs">
                      <tr>
                        <th className="p-4">Lender</th>
                        <th className="p-4">Account Type</th>
                        <th className="p-4">Event</th>
                        <th className="p-4">Date</th>
                        <th className="p-4">Amount</th>
                      </tr>
                    </thead>

                    <tbody>
                      {selectedMonthEMIs.map((emi) => (
                        <tr
                          key={emi.id}
                          className="border-t border-[#302A20] hover:bg-[#C6A66B]/5 transition-colors"
                        >
                          <td className="p-4">{emi.lender}</td>

                          <td className="p-4">{emi.account_type}</td>

                          <td className="p-4">
                            <span
                              className={
                                emi.event_type === "paid"
                                  ? "text-[#8FC99A]"
                                  : "text-[#E0C58E]"
                              }
                            >
                              {emi.event_type === "paid"
                                ? "Last reported payment"
                                : "Estimated next EMI"}
                            </span>
                          </td>

                          <td className="p-4">
                            {formatDate(emi.event_date)}
                          </td>

                          <td className="p-4 font-medium">
                            {formatINR(emi.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>

                  </table>

                </div>

              ) : (
                <p className="text-sm text-[#A6A096]">
                  No estimated EMI debits for this month.
                </p>
              )}

            </div>

          </section>
        )}

      </main>
    </div>
  );
}

export default AnalyticsPage;