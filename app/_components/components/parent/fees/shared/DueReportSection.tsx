"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ClipboardList } from "lucide-react";
import type { StudentFeeDueReport } from "@/lib/fees/buildStudentFeeDueReport";
import { fetchMyDueReport } from "@/lib/api/parentDueReport";
import { Badge } from "../../../common/ui";
import { Sheet } from "../../kit/diary";
import { HEAD_STATUS_KEYS, formatRupee, headStatus, type DueHeadRow } from "./parentFeesHelpers";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

type Row = { key: string; label: string; fee: number; concession: number; paid: number; due: number };

/**
 * Head-by-head breakdown. Uses the school's Fee Due Report figures (fee, concession, paid, due) so they
 * match what the office sees; falls back to the fee record's own heads if that report can't load.
 */
export function DueReportSection({ fallbackRows }: { fallbackRows: DueHeadRow[] }) {
  const { t } = useParentT();
  const stLabel = (label: string) => t(HEAD_STATUS_KEYS[label as keyof typeof HEAD_STATUS_KEYS] ?? "fee.st.na");
  const [report, setReport] = useState<StudentFeeDueReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchMyDueReport()
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok || !data.report) setFailed(true);
        else setReport(data.report);
      })
      .catch(() => active && setFailed(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const rows: Row[] = report
    ? report.heads.map((h) => ({ key: h.key, label: h.label, fee: h.fee, concession: h.concession, paid: h.paid, due: h.due }))
    : fallbackRows.map((h) => ({ key: h.key, label: h.label, fee: h.total, concession: 0, paid: h.paid, due: h.due }));
  const totals = report
    ? { fee: report.totals.fee, concession: report.totals.discount, paid: report.totals.paid, due: report.totals.due }
    : rows.reduce(
        (t, r) => ({ fee: t.fee + r.fee, concession: t.concession + r.concession, paid: t.paid + r.paid, due: t.due + r.due }),
        { fee: 0, concession: 0, paid: 0, due: 0 }
      );
  const showConcession = rows.some((r) => r.concession > 0);

  return (
    <Sheet
      title={t("fee.breakdown")}
      description={t("fee.breakdownDesc")}
      icon={ClipboardList}
      actions={
        !loading && rows.length > 0 ? (
          <span className="text-xs text-fg-subtle">
            {t("fee.due")} <span className="font-semibold text-fg tabular-nums">{formatRupee(totals.due)}</span>
          </span>
        ) : null
      }
      bodyClassName=""
    >
      {loading ? (
        <div className="space-y-2 p-5 animate-pulse" aria-label="Loading fee breakdown">
          <div className="h-10 rounded-lg bg-elev-2" />
          <div className="h-10 rounded-lg bg-elev-2" />
          <div className="h-10 rounded-lg bg-elev-2" />
        </div>
      ) : rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-fg-subtle">{t("fee.noFees")}</p>
      ) : (
        <>
          {/* Phones: one row per head */}
          <ul className="divide-y divide-line-subtle md:hidden">
            {rows.map((r) => {
              const st = headStatus(r.due, r.fee - r.concession);
              return (
                <li key={r.key} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 truncate text-sm font-medium text-fg">{r.label}</p>
                    <Badge tone={st.tone}>{stLabel(st.label)}</Badge>
                  </div>
                  <div className="mt-1.5 flex items-end justify-between gap-3">
                    <p className="text-[11px] leading-relaxed text-fg-subtle tabular-nums">
                      {t("fee.fee")} {formatRupee(r.fee)}
                      {r.concession > 0 && <> · {t("fee.conc")} {formatRupee(r.concession)}</>}
                      <br />
                      {t("fee.paid")} <span className="text-success">{formatRupee(r.paid)}</span>
                    </p>
                    <p className="text-right">
                      <span className="block text-[10px] text-fg-subtle">{t("fee.due")}</span>
                      <span className="text-[15px] font-semibold tabular-nums text-fg">{formatRupee(r.due)}</span>
                    </p>
                  </div>
                </li>
              );
            })}
            <li className="flex items-center justify-between bg-well px-4 py-3 text-sm font-semibold">
              <span className="text-fg">{t("fee.totalDue")}</span>
              <span className="tabular-nums text-fg">{formatRupee(totals.due)}</span>
            </li>
          </ul>

          {/* Tablet & desktop: table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-well text-xs font-medium text-fg-subtle">
                <tr>
                  <th className="px-6 py-3 text-left">{t("fee.feeHead")}</th>
                  <th className="px-6 py-3 text-right">{t("fee.fee")}</th>
                  {showConcession && <th className="px-6 py-3 text-right">{t("fee.concession")}</th>}
                  <th className="px-6 py-3 text-right">{t("fee.paid")}</th>
                  <th className="px-6 py-3 text-right">{t("fee.due")}</th>
                  <th className="px-6 py-3 text-center">{t("fee.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {rows.map((r) => {
                  const st = headStatus(r.due, r.fee - r.concession);
                  return (
                    <tr key={r.key} className="hover:bg-elev-2">
                      <td className="px-6 py-3 text-fg">{r.label}</td>
                      <td className="px-6 py-3 text-right tabular-nums text-fg">{formatRupee(r.fee)}</td>
                      {showConcession && <td className="px-6 py-3 text-right tabular-nums text-fg-muted">{formatRupee(r.concession)}</td>}
                      <td className="px-6 py-3 text-right tabular-nums text-success">{formatRupee(r.paid)}</td>
                      <td className="px-6 py-3 text-right font-semibold tabular-nums text-fg">{formatRupee(r.due)}</td>
                      <td className="px-6 py-3 text-center">
                        <Badge tone={st.tone}>{stLabel(st.label)}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-line bg-well font-semibold">
                <tr>
                  <td className="px-6 py-3 text-fg">{t("fee.total")}</td>
                  <td className="px-6 py-3 text-right tabular-nums text-fg">{formatRupee(totals.fee)}</td>
                  {showConcession && <td className="px-6 py-3 text-right tabular-nums text-fg-muted">{formatRupee(totals.concession)}</td>}
                  <td className="px-6 py-3 text-right tabular-nums text-success">{formatRupee(totals.paid)}</td>
                  <td className="px-6 py-3 text-right tabular-nums text-fg">{formatRupee(totals.due)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {failed && (
            <p className="border-t border-line px-5 py-2.5 text-[11px] text-fg-subtle">
              {t("fee.fallbackNote")}
            </p>
          )}

          {report?.previousYear && report.previousYear.due > 0 && (
            <div className="border-t border-line p-4 sm:p-5">
              <div className="flex items-start gap-3 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3.5 text-sm">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-300" />
                <div className="min-w-0">
                  <p className="font-semibold text-amber-800 dark:text-amber-200">
                    {t("fee.prevYearDue", { amt: formatRupee(report.previousYear.due) })}
                  </p>
                  <p className="mt-0.5 text-xs text-fg-muted tabular-nums">
                    {t("fee.fee")} {formatRupee(report.previousYear.fee)}
                    {report.previousYear.concession > 0 && <> · {t("fee.concession")} {formatRupee(report.previousYear.concession)}</>} ·{" "}
                    {t("fee.paid")} {formatRupee(report.previousYear.paid)} — {t("fee.prevYearNote")}
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}
