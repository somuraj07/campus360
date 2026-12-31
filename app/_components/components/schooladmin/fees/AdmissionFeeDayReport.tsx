"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronDown, FileSpreadsheet, FileText, RefreshCw } from "lucide-react";
import {
  Alert,
  EmptyState,
  LoadingBlock,
  Panel,
  Segmented,
  btnClass,
  fieldClass,
  fieldLabelClass,
} from "../../common/ui";
import { defaultDateRange, type GroupMode, type ReportPayload } from "./shared";
import { exportAdmissionFeeReportExcel } from "./shared";
import { exportAdmissionFeeReportPdf } from "./shared";
import { fetchAdmissionFeeReport } from "@/lib/api/admissionFeeReport";

export default function AdmissionFeeDayReport() {
  const [{ from, to }, setRange] = useState(defaultDateRange);
  const [groupMode, setGroupMode] = useState<GroupMode>("day");
  const [data, setData] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { ok, data: body } = await fetchAdmissionFeeReport(from, to);
      if (!ok) throw new Error(typeof body.message === "string" ? body.message : "Failed to load report");
      setData(body as ReportPayload);
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : "Failed to load report");
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const buckets = useMemo(() => {
    if (!data) return [];
    return groupMode === "day" ? data.byDay : data.byMonth;
  }, [data, groupMode]);

  const channelTotals = data?.totalsByChannel;

  const exportExcel = () => {
    if (!data) return;
    exportAdmissionFeeReportExcel(data, groupMode, buckets);
  };

  const exportPdf = async () => {
    if (!data) return;
    await exportAdmissionFeeReportPdf(data, groupMode, buckets);
  };

  const periodLabel = (period: string) => {
    if (groupMode === "day") {
      const d = new Date(`${period}T00:00:00`);
      return Number.isNaN(d.getTime())
        ? period
        : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    }
    const d = new Date(`${period}-01T00:00:00`);
    return Number.isNaN(d.getTime()) ? period : d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  };

  return (
    <Panel
      title="Admission fee report"
      description="Admission fees paid on applications, by paid date"
      icon={CalendarDays}
      bodyClassName="p-0"
      actions={
        <>
          <button type="button" disabled={!data || loading} onClick={exportExcel} className={btnClass("secondary", "sm")}>
            <FileSpreadsheet size={14} />
            Excel
          </button>
          <button
            type="button"
            disabled={!data || loading}
            onClick={() => void exportPdf()}
            className={btnClass("secondary", "sm")}
          >
            <FileText size={14} />
            PDF
          </button>
        </>
      }
    >
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className={fieldLabelClass}>From</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
              className={`${fieldClass} h-10 w-auto`}
            />
          </label>
          <label className="block">
            <span className={fieldLabelClass}>To</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
              className={`${fieldClass} h-10 w-auto`}
            />
          </label>
          <button type="button" onClick={() => void load()} disabled={loading} className={btnClass("secondary")}>
            <RefreshCw size={15} className={loading ? "animate-spin" : undefined} />
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>
        <Segmented<GroupMode>
          value={groupMode}
          onChange={setGroupMode}
          options={[
            { value: "day", label: "By day" },
            { value: "month", label: "By month" },
          ]}
        />
      </div>

      <div className="space-y-5 p-5">
        {error ? <Alert tone="error">{error}</Alert> : null}

        {data && !loading ? (
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Applications paid" value={data.totals.count.toLocaleString("en-IN")} />
            <Stat label="Total collected" value={`₹${data.totals.amount.toLocaleString("en-IN")}`} strong />
            <Stat
              label="Cash"
              value={`₹${(channelTotals?.cash?.amount ?? 0).toLocaleString("en-IN")}`}
              hint={`${channelTotals?.cash?.count ?? 0} application(s)`}
            />
            <Stat
              label="Online"
              value={`₹${(channelTotals?.online?.amount ?? 0).toLocaleString("en-IN")}`}
              hint={`${channelTotals?.online?.count ?? 0} application(s)`}
            />
          </dl>
        ) : null}

        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="px-4 py-2.5">{groupMode === "day" ? "Date" : "Month"}</th>
                <th className="px-4 py-2.5 text-right">Applications</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {loading ? (
                <tr>
                  <td colSpan={3}>
                    <LoadingBlock label="Loading report…" />
                  </td>
                </tr>
              ) : buckets.length === 0 ? (
                <tr>
                  <td colSpan={3}>
                    <EmptyState icon={CalendarDays} title="No admission fees in this range" description="Try widening the dates." />
                  </td>
                </tr>
              ) : (
                buckets.map((b) => (
                  <tr key={b.period} className="transition-colors hover:bg-elev-2">
                    <td className="px-4 py-2.5 text-fg" title={b.period}>
                      {periodLabel(b.period)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-fg-muted tabular-nums">{b.count}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-fg tabular-nums">
                      ₹{b.amount.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data && data.applications.length > 0 && !loading ? (
          <details className="group rounded-xl border border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">
              <span>
                Application detail{" "}
                <span className="font-normal text-fg-subtle">({data.applications.length.toLocaleString("en-IN")})</span>
              </span>
              <ChevronDown size={16} className="text-fg-subtle transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="max-h-80 overflow-auto border-t border-line">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="sticky top-0 border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                  <tr>
                    <th className="px-4 py-2.5">App. no.</th>
                    <th className="px-4 py-2.5">Applicant</th>
                    <th className="px-4 py-2.5">Class / grade</th>
                    <th className="px-4 py-2.5 text-right">Fee</th>
                    <th className="px-4 py-2.5">Paid on</th>
                    <th className="px-4 py-2.5">Mode</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {data.applications.map((a) => (
                    <tr key={`${a.applicationNo}-${a.paidAtIso}`} className="transition-colors hover:bg-elev-2">
                      <td className="px-4 py-2.5 font-mono text-xs text-fg">{a.applicationNo}</td>
                      <td className="px-4 py-2.5 font-medium text-fg">{a.applicantName}</td>
                      <td className="px-4 py-2.5 text-fg-muted">{a.classOrGrade}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-fg tabular-nums">
                        ₹{a.admissionFee.toLocaleString("en-IN")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-fg-muted">
                        {new Date(a.paidAtIso).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-4 py-2.5 text-fg-muted">{a.paymentMode || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ) : null}
      </div>
    </Panel>
  );
}

function Stat({ label, value, hint, strong = false }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className={`mt-1 text-xl font-semibold tabular-nums ${strong ? "text-primary" : "text-fg"}`}>{value}</dd>
      {hint ? <dd className="mt-0.5 text-xs text-fg-subtle">{hint}</dd> : null}
    </div>
  );
}
