import { RotateCcw } from "lucide-react";
import { Badge, btnClass } from "../../../../common/ui";
import type { TransactionItem } from "../../RefundModal";
import { isOfflinePaymentGateway } from "@/lib/fees/feePaymentGateway";

export function FeeTransactionsTable({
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
    <div className="hidden overflow-x-auto sm:block">
      <table className="w-full min-w-[960px] text-left text-sm">
        <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          <tr>
            <th className="px-5 py-2.5">Date</th>
            <th className="px-3 py-2.5">Student</th>
            <th className="px-3 py-2.5">Class</th>
            <th className="px-3 py-2.5">Method</th>
            <th className="px-3 py-2.5">Collected by</th>
            <th className="px-3 py-2.5">Ref / UTR</th>
            <th className="px-3 py-2.5 text-right">Amount</th>
            <th className="px-3 py-2.5 text-right">Refunded</th>
            <th className="px-5 py-2.5 text-right">
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line-subtle">
          {transactions.map((t) => {
            const refunded = t.amount - t.refundable;
            return (
              <tr key={t.id} className="transition-colors hover:bg-elev-2">
                <td className="whitespace-nowrap px-5 py-3 text-fg-muted tabular-nums">
                  {new Date(t.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                </td>
                <td className="px-3 py-3">
                  <button
                    type="button"
                    className="text-left font-semibold text-fg underline-offset-2 hover:text-primary hover:underline"
                    title="Open student fee details"
                    onMouseEnter={() => onPrefetchStudent(t.student.id)}
                    onFocus={() => onPrefetchStudent(t.student.id)}
                    onClick={() => onOpenStudent(t.student.id)}
                  >
                    {t.student.user?.name || t.student.admissionNumber || "—"}
                  </button>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-fg-muted">
                  {t.student.class
                    ? `${t.student.class.name}${t.student.class.section ? `-${t.student.class.section}` : ""}`
                    : "—"}
                </td>
                <td className="px-3 py-3 text-fg-muted">
                  <span className="block">{t.gateway}</span>
                  {t.hyperpgStatus ? (
                    <span className="block text-xs text-fg-subtle">
                      {t.hyperpgStatus}
                      {typeof t.hyperpgStatusId === "number" ? ` (${t.hyperpgStatusId})` : ""}
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-3 text-fg-muted">
                  {isOfflinePaymentGateway(t.gateway) ? t.collectedByName || "—" : "—"}
                </td>
                <td className="max-w-[12rem] break-all px-3 py-3 font-mono text-xs text-fg-muted">{t.transactionId || "—"}</td>
                <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-fg tabular-nums">
                  ₹{t.amount.toLocaleString("en-IN")}
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                  {refunded > 0 ? (
                    <span className="text-amber-700 dark:text-amber-400">₹{refunded.toLocaleString("en-IN")}</span>
                  ) : (
                    <span className="text-fg-faint">—</span>
                  )}
                </td>
                <td className="px-5 py-3 text-right">
                  {t.refundable > 0 ? (
                    <button type="button" onClick={() => onRefund(t)} className={btnClass("secondary", "sm")}>
                      <RotateCcw size={13} />
                      Refund
                    </button>
                  ) : (
                    <Badge tone="gold">Refunded</Badge>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
