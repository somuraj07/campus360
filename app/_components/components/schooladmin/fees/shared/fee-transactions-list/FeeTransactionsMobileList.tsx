import { Badge, btnClass } from "../../../../common/ui";
import type { TransactionItem } from "../../RefundModal";
import { isOfflinePaymentGateway } from "@/lib/fees/feePaymentGateway";

export function FeeTransactionsMobileList({
  transactions,
  onOpenStudent,
  onPrefetchStudent,
  onRefund,
}: {
  transactions: TransactionItem[];
  onOpenStudent: (studentId: string) => void;
  onPrefetchStudent: (studentId: string) => void;
  onRefund: (t: TransactionItem) => void;
}) {
  return (
    <ul className="divide-y divide-line-subtle sm:hidden">
      {transactions.map((t) => {
        const refunded = t.amount - t.refundable;
        return (
          <li key={t.id} className="px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <button
                  type="button"
                  className="text-left font-semibold text-fg underline-offset-2 hover:underline"
                  onMouseEnter={() => onPrefetchStudent(t.student.id)}
                  onClick={() => onOpenStudent(t.student.id)}
                >
                  {t.student.user?.name || t.student.admissionNumber || "—"}
                </button>
                <p className="mt-0.5 text-xs text-fg-subtle">
                  {new Date(t.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  {" · "}
                  {t.student.class
                    ? `${t.student.class.name}${t.student.class.section ? `-${t.student.class.section}` : ""}`
                    : "—"}
                  {" · "}
                  {t.gateway}
                </p>
              </div>
              <span className="shrink-0 font-semibold text-fg tabular-nums">₹{t.amount.toLocaleString("en-IN")}</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-fg-subtle">
              <span className="min-w-0 break-all">
                {t.transactionId ? `Ref ${t.transactionId}` : "No reference"}
                {isOfflinePaymentGateway(t.gateway) && t.collectedByName ? ` · by ${t.collectedByName}` : ""}
                {refunded > 0 ? (
                  <span className="text-amber-700 dark:text-amber-400"> · ₹{refunded.toLocaleString("en-IN")} refunded</span>
                ) : null}
              </span>
              {t.refundable > 0 ? (
                <button type="button" onClick={() => onRefund(t)} className={btnClass("secondary", "sm")}>
                  Refund
                </button>
              ) : (
                <Badge tone="gold">Refunded</Badge>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
