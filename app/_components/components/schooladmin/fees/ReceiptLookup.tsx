"use client";

import { formatReceiptNo } from "@/lib/fees/receiptNumber";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { History, ReceiptText, Search, SearchCheck, Trash2 } from "lucide-react";
import { formatRupee } from "@/lib/formatRupee";
import { schoolAdminStudentDetailsFeesUrl } from "./studentDetailsNav";
import { Alert, EmptyState, Panel, btnClass, fieldClass, fieldLabelClass } from "../../common/ui";

type HistoryEvent = {
  id: string;
  action: string;
  actorName: string | null;
  actorRole: string | null;
  summary: string | null;
  createdAt: string;
};

type FoundPayment = {
  id: string;
  receiptNo: number | null;
  createdAt: string;
  amount: number;
  status: string;
  purpose: string;
  gateway: string | null;
  transactionId: string | null;
  gatewayStatus: string | null;
  collectedByName: string | null;
  refundedTotal: number;
  student: { id: string; name: string | null; admissionNumber: string; class: string | null };
  heads: Array<{ name: string; amount: number; type: string }>;
  history: HistoryEvent[];
};

type DeletedPayment = {
  auditId: string;
  receiptNo: number | null;
  paymentId: string;
  deletedAt: string;
  deletedBy: string | null;
  deletedByRole: string | null;
  summary: string | null;
  amount: number | null;
  transactionId: string | null;
  originalDate: string | null;
  heads: Array<{ name: string | null; amount: number | null }>;
  student: { name: string | null; admissionNumber: string } | null;
};

type LookupResult = { payments: FoundPayment[]; deleted: DeletedPayment[]; truncated: boolean };

const ACTION_LABEL: Record<string, string> = {
  CREATE: "Recorded",
  UPDATE: "Edited",
  DELETE: "Deleted",
  REFUND: "Refunded",
  STATUS: "Gateway update",
  ALERT: "Needs review",
};

function statusClass(status: string): string {
  const s = status.toUpperCase();
  if (s === "SUCCESS" || s === "COMPLETED") return "border-emerald-400/40 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300";
  if (s === "FAILED") return "border-red-400/40 bg-red-400/10 text-red-700 dark:text-red-300";
  return "border-amber-400/40 bg-amber-400/10 text-amber-700 dark:text-amber-300";
}

function fmtDate(value: string | null): string {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "-"
    : d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function fmtDay(value: string | null): string {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

const inputClass = fieldClass;

export default function ReceiptLookup() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [amount, setAmount] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [openHistory, setOpenHistory] = useState<Record<string, boolean>>({});

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (loading) return;
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (amount.trim()) params.set("amount", amount.trim());
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/fees/receipt-lookup?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResult(null);
        setError(typeof data.message === "string" ? data.message : "Search failed");
        return;
      }
      setResult(data as LookupResult);
      setOpenHistory({});
    } catch {
      setResult(null);
      setError("Search failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    setQ("");
    setAmount("");
    setFrom("");
    setTo("");
    setResult(null);
    setError(null);
  };

  const nothingFound = result && result.payments.length === 0 && result.deleted.length === 0;

  return (
    <div className="space-y-5">
      <Panel
        title="Find a payment"
        description="Searches every payment — including pending, failed and deleted ones. Receipt numbers look like R-000123 (or just 123)."
        icon={SearchCheck}
      >
        <form onSubmit={search} className="space-y-3">
          <label className="block">
            <span className={fieldLabelClass}>Receipt no., UTR / reference, student name, admission no. or payment ID</span>
            <span className="relative block">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-faint" aria-hidden />
              <input
                className={`${inputClass} h-12 pl-11 text-base`}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. R-000123, 074228089717 or ADM/2026/LS33"
                maxLength={100}
                autoFocus
              />
            </span>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
            <label className="block">
              <span className={fieldLabelClass}>Amount (₹)</span>
              <input
                className={`${inputClass} tabular-nums`}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                placeholder="e.g. 12550"
              />
            </label>
            <label className="block">
              <span className={fieldLabelClass}>From</span>
              <input type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="block">
              <span className={fieldLabelClass}>To</span>
              <input type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
            <div className="flex gap-2 sm:col-span-3 lg:col-span-1">
              <button type="button" onClick={clear} className={`${btnClass("ghost")} h-11`}>
                Clear
              </button>
              <button type="submit" disabled={loading} className={`${btnClass("primary")} h-11 flex-1 lg:flex-none`}>
                <Search size={16} />
                {loading ? "Searching…" : "Search"}
              </button>
            </div>
          </div>
        </form>
      </Panel>

      {error && (
        <Alert tone="error">{error}</Alert>
      )}

      {nothingFound && (
        <div className="rounded-2xl border border-line bg-elev-1 px-5 py-4 text-sm text-fg-muted">
          <p className="mb-1 font-semibold text-fg">No matching payment</p>
          No payment, including deleted ones, matches this search. Check the reference number for typos, or try the
          amount and date on their own. If the parent paid online or by bank transfer, the money may not have reached
          the school account yet.
        </div>
      )}

      {result && result.payments.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-semibold text-fg">
            {result.payments.length} payment{result.payments.length === 1 ? "" : "s"} found
            {result.truncated ? " (showing the most recent; narrow the search to see others)" : ""}
          </p>
          {result.payments.map((p) => {
            const open = Boolean(openHistory[p.id]);
            return (
              <article key={p.id} className="rounded-2xl border border-line bg-elev-1 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => router.push(schoolAdminStudentDetailsFeesUrl(p.student.id))}
                      className="text-left text-[15px] font-semibold text-fg underline-offset-2 hover:text-primary hover:underline"
                    >
                      {p.student.name ?? "Student"}
                    </button>
                    <p className="mt-0.5 text-xs text-fg-subtle">
                      <span className="mr-2 inline-flex rounded-md bg-primary/10 px-1.5 py-0.5 font-mono font-semibold text-primary">
                        {formatReceiptNo(p.receiptNo)}
                      </span>
                      {p.student.admissionNumber}
                      {p.student.class ? ` · ${p.student.class}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-semibold tracking-tight text-fg tabular-nums">₹{formatRupee(p.amount)}</p>
                    <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${statusClass(p.status)}`}>
                      {p.status}
                    </span>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-line pt-3 text-xs text-fg-muted sm:grid-cols-3">
                  <div>
                    <dt className="text-fg-subtle">Date</dt>
                    <dd className="mt-0.5 text-fg">{fmtDay(p.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-fg-subtle">Mode</dt>
                    <dd className="mt-0.5 text-fg">{p.gateway ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-fg-subtle">Reference</dt>
                    <dd className="mt-0.5 break-all font-mono text-fg">{p.transactionId ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-fg-subtle">Collected by</dt>
                    <dd className="mt-0.5 text-fg">{p.collectedByName ?? "-"}</dd>
                  </div>
                  {p.purpose !== "FEES" && (
                    <div>
                      <dt className="text-fg-subtle">Purpose</dt>
                      <dd className="mt-0.5 text-fg">{p.purpose}</dd>
                    </div>
                  )}
                  {p.refundedTotal > 0 && (
                    <div>
                      <dt className="text-fg-subtle">Refunded</dt>
                      <dd className="mt-0.5 text-fg">₹{formatRupee(p.refundedTotal)}</dd>
                    </div>
                  )}
                </dl>

                {p.heads.length > 0 && (
                  <p className="mt-2 text-xs text-fg-muted">
                    Paid towards: {p.heads.map((h) => `${h.name} ₹${formatRupee(h.amount)}`).join(", ")}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setOpenHistory((prev) => ({ ...prev, [p.id]: !open }))}
                  aria-expanded={open}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
                >
                  <History size={14} />
                  {open ? "Hide history" : `History (${p.history.length})`}
                </button>
                {open && (
                  <ol className="mt-2 space-y-1.5 border-l border-line pl-3 text-xs text-fg-muted">
                    {p.history.length === 0 && (
                      <li className="text-fg-subtle">
                        No history recorded. Payments made before the audit trail was added have no history.
                      </li>
                    )}
                    {p.history.map((h) => (
                      <li key={h.id}>
                        <span className="font-medium text-fg">{ACTION_LABEL[h.action] ?? h.action}</span>{" "}
                        by {h.actorName ?? "unknown"}
                        {h.actorRole ? ` (${h.actorRole.toLowerCase()})` : ""} · {fmtDate(h.createdAt)}
                        {h.summary && <span className="block text-fg-muted">{h.summary}</span>}
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!result && !loading && !error && (
        <div className="rounded-2xl border border-dashed border-line">
          <EmptyState
            icon={ReceiptText}
            title="Search for a receipt"
            description="Type what's printed on the parent's receipt — a receipt number, UTR or the student's name."
          />
        </div>
      )}

      {result && result.deleted.length > 0 && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-red-700 dark:text-red-300">
            <Trash2 size={15} />
            Deleted payments that match
          </p>
          {result.deleted.map((d) => (
            <article key={d.auditId} className="rounded-2xl border border-red-500/25 bg-red-500/5 p-5 text-xs text-fg-muted">
              <p className="text-sm font-semibold text-fg">
                ₹{d.amount !== null ? formatRupee(d.amount) : "?"}
                {d.student ? ` · ${d.student.name ?? "Student"} (${d.student.admissionNumber})` : ""}
              </p>
              <p className="mt-1">
                Deleted by <span className="text-fg">{d.deletedBy ?? "unknown"}</span>
                {d.deletedByRole ? ` (${d.deletedByRole.toLowerCase()})` : ""} on {fmtDate(d.deletedAt)}
              </p>
              <p className="mt-1">
                Originally paid {fmtDay(d.originalDate)}
                {d.receiptNo ? ` · Receipt ${formatReceiptNo(d.receiptNo)}` : ""}
                {d.transactionId ? ` · Reference ${d.transactionId}` : ""}
              </p>
              {d.heads.length > 0 && (
                <p className="mt-1 text-fg-muted">
                  It covered: {d.heads.map((h) => `${h.name ?? "Fee"} ₹${h.amount !== null ? formatRupee(h.amount) : "?"}`).join(", ")}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
