"use client";

import { Info } from "lucide-react";
import type { ParentFeesPayload } from "@/lib/parent/loadParentPortal";
import { Alert } from "../../../common/ui";
import { Meter, Stamp } from "../../kit/diary";
import { formatRupee } from "./parentFeesHelpers";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

/** The year's fee as a receipt: what's left to pay, how far along it is, and the figures behind it. */
export function FeeSummarySection({ fee, progress }: { fee: ParentFeesPayload; progress: number }) {
  const { t } = useParentT();
  const cleared = fee.remainingFee <= 0;
  const concession = Math.max(0, (fee.totalFee || 0) - (fee.finalFee || 0));
  const lines = [
    { label: t("fee.totalFee"), value: formatRupee(fee.totalFee) },
    ...(concession > 0 ? [{ label: t("fee.concession"), value: `− ${formatRupee(concession)}` }] : []),
    { label: t("fee.payable"), value: formatRupee(fee.finalFee) },
    { label: t("fee.paid"), value: formatRupee(fee.amountPaid), tone: "text-success" },
  ];
  return (
    <div className="space-y-4">
      <section className="grid overflow-hidden rounded-2xl border border-line bg-elev-1 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="relative p-5 sm:p-8">
          <p className="text-[13px] text-fg-subtle">{cleared ? t("fee.thisYear") : t("fee.outstanding")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="font-display text-[40px] font-medium leading-none tracking-tight text-fg tabular-nums sm:text-[56px]">
              {cleared ? formatRupee(fee.amountPaid) : formatRupee(fee.remainingFee)}
            </p>
            {cleared && (
              <Stamp tone="green" size="lg">
                {t("fee.allPaid")}
              </Stamp>
            )}
          </div>

          <div className="mt-8 max-w-xl">
            <Meter pct={progress} tone="success" className="h-2.5" />
            <p className="mt-2 text-xs text-fg-subtle tabular-nums">
              {t("fee.paidOf", { paid: formatRupee(fee.amountPaid), total: formatRupee(fee.finalFee) })} · {Math.round(progress)}%
            </p>
          </div>
        </div>

        {/* The receipt's tally column */}
        <dl className="border-t border-dashed border-line-strong bg-well px-5 py-4 font-mono text-[13px] sm:px-8 md:border-l md:border-t-0 md:py-6">
          {lines.map((l) => (
            <div key={l.label} className="flex items-baseline justify-between gap-4 py-1.5">
              <dt className="min-w-0 truncate font-sans text-fg-subtle">{l.label}</dt>
              <dd className={`shrink-0 tabular-nums ${l.tone ?? "text-fg"}`}>{l.value}</dd>
            </div>
          ))}
          <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-dashed border-line-strong pt-3">
            <dt className="font-sans font-medium text-fg">{t("fee.due")}</dt>
            <dd className="shrink-0 text-[15px] font-semibold tabular-nums text-fg">{formatRupee(Math.max(0, fee.remainingFee))}</dd>
          </div>
        </dl>
      </section>

      {!cleared && (
        <Alert tone="info">
          <span className="flex items-start gap-2">
            <Info size={16} className="mt-0.5 shrink-0" />
            <span>{t("fee.payAtOffice")}</span>
          </span>
        </Alert>
      )}
    </div>
  );
}
