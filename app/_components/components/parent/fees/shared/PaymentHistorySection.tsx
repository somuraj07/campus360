"use client";

import { ArrowDownLeft, ArrowUpRight, CreditCard, Download, Loader2 } from "lucide-react";
import type { ParentFeesPayload } from "@/lib/parent/loadParentPortal";
import { Badge, EmptyState } from "../../../common/ui";
import { Sheet } from "../../kit/diary";
import { PAYMENT_METHOD_KEYS, formatPaymentMethod, formatRupee } from "./parentFeesHelpers";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

type Transaction =
  | ({ type: "payment" } & ParentFeesPayload["payments"][number])
  | ({ type: "refund" } & ParentFeesPayload["refunds"][number]);

function when(value: string, locale: string) {
  return new Date(value).toLocaleString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function PaymentHistorySection({
  transactions,
  generatingPdfId,
  onDownloadInvoice,
}: {
  transactions: Transaction[];
  generatingPdfId: string | null;
  onDownloadInvoice: (payment: ParentFeesPayload["payments"][number]) => void;
}) {
  const { t, locale } = useParentT();
  const method = (gateway?: string) => {
    const label = formatPaymentMethod(gateway);
    const key = PAYMENT_METHOD_KEYS[label];
    return key ? t(key) : label;
  };
  return (
    <Sheet title={t("fee.history")} description={t("fee.historyDesc")} icon={CreditCard} bodyClassName="">
      {transactions.length === 0 ? (
        <EmptyState icon={CreditCard} title={t("fee.noPayments")} description={t("fee.noPaymentsDesc")} />
      ) : (
        <ul className="divide-y divide-line-subtle">
          {transactions.map((tx) =>
            tx.type === "payment" ? (
              <li key={`pay-${tx.id}`} className="px-4 py-3.5 sm:px-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                    <ArrowDownLeft size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[15px] font-semibold tabular-nums text-fg">{formatRupee(tx.amount)}</p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {tx.status !== "SUCCESS" && <Badge tone="gold">{tx.status.toLowerCase()}</Badge>}
                        {tx.status === "SUCCESS" && (
                          <button
                            type="button"
                            onClick={() => onDownloadInvoice(tx)}
                            disabled={generatingPdfId === tx.id}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted transition hover:bg-elev-2 hover:text-fg disabled:opacity-60"
                            aria-label={t("fee.downloadReceipt")}
                            title={t("fee.downloadReceipt")}
                          >
                            {generatingPdfId === tx.id ? <Loader2 size={16} className="animate-spin text-primary" /> : <Download size={16} />}
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-fg-subtle">
                      {when(tx.createdAt, locale)} · {method(tx.gateway)}
                    </p>
                    {tx.transactionId && <p className="mt-0.5 break-all text-[11px] text-fg-faint">{t("fee.ref", { id: tx.transactionId })}</p>}
                    {tx.allocations && tx.allocations.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {tx.allocations.map((a, i) => (
                          <span
                            key={`${tx.id}-${i}`}
                            className="rounded-md bg-elev-2 px-2 py-0.5 text-[11px] text-fg-muted tabular-nums"
                          >
                            {a.label} · {formatRupee(a.amount)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            ) : (
              <li key={`ref-${tx.id}`} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300">
                  <ArrowUpRight size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[15px] font-semibold tabular-nums text-fg">− {formatRupee(tx.amount)}</p>
                    <Badge tone="gold">{t("fee.refund")}</Badge>
                  </div>
                  <p className="text-xs text-fg-subtle">{when(tx.createdAt, locale)}</p>
                </div>
              </li>
            )
          )}
        </ul>
      )}
    </Sheet>
  );
}
