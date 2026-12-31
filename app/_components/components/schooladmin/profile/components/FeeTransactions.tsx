import { Receipt, Printer, Pencil, Trash2 } from "lucide-react";
import { Badge, EmptyState, LoadingBlock, btnClass } from "../../../common/ui";
import FeePaymentReceiptTemplate from "../../../pdf/FeePaymentReceiptTemplate";
import { formatReceiptTransactionDate } from "@/lib/fees/receiptDates";
import { isOfflinePaymentGateway } from "@/lib/fees/feePaymentGateway";
import type { FeeTransactionsProps as Props } from "./shared";
import { formatPaymentMethod, isSyntheticPaymentId } from "./shared";
import { useFeeTransactionsState } from "./shared";
import { EditPaymentDialog } from "./shared";

export const FeeTransactions = (props: Props) => {
  const { studentId = "", feesRecordingDisabled = false, transactionsLoading = false } = props;
  const {
    receiptRef,
    receiptData,
    printingId,
    editing,
    editAmount,
    setEditAmount,
    editRef,
    setEditRef,
    editGateway,
    setEditGateway,
    editDate,
    setEditDate,
    saving,
    deletingId,
    selectedReceiptIds,
    transactionRows,
    hasFee,
    totalPaid,
    total,
    hasAny,
    openEdit,
    closeEdit,
    saveEdit,
    confirmDelete,
    handlePrintReceipt,
    toggleReceiptSelection,
    printSelectedReceipts,
  } = useFeeTransactionsState(props);

  return (
    <section
      id="student-profile-fees-section"
      className="min-w-0 w-full scroll-mt-28 overflow-hidden rounded-2xl border border-line bg-elev-1 sm:scroll-mt-24"
    >
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Receipt size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-fg">Transactions</h2>
            <p className="mt-0.5 text-xs text-fg-subtle">
              {hasFee ? (
                <>
                  <span className="font-medium text-fg tabular-nums">₹{totalPaid.toLocaleString("en-IN")}</span> paid of{" "}
                  <span className="tabular-nums">₹{total.toLocaleString("en-IN")}</span>
                </>
              ) : (
                "Payments, receipts and edits"
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={printSelectedReceipts}
          disabled={selectedReceiptIds.length === 0 || printingId === "bulk"}
          className={btnClass("secondary", "sm")}
        >
          <Printer size={14} />
          {printingId === "bulk" ? "Printing…" : `Print selected (${selectedReceiptIds.length})`}
        </button>
      </div>

      {!transactionsLoading && !hasAny ? (
        <EmptyState icon={Receipt} title="No transactions yet" description="Payments recorded for this student will appear here." />
      ) : transactionsLoading && transactionRows.length === 0 ? (
        <LoadingBlock label="Loading transaction history…" />
      ) : (
        <div className="w-full overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="w-10 py-2.5 pl-5 pr-2" aria-label="Select" />
                <th className="whitespace-nowrap px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Fee type</th>
                <th className="whitespace-nowrap px-3 py-2.5">Method</th>
                <th className="hidden px-3 py-2.5 md:table-cell">Collected by</th>
                <th className="hidden px-3 py-2.5 lg:table-cell">UTR / Ref</th>
                <th className="whitespace-nowrap px-3 py-2.5">Status</th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">Amount</th>
                <th className="whitespace-nowrap py-2.5 pl-3 pr-5 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {transactionRows.map((row) => {
                const payment = row.sourcePayment;
                const synthetic = isSyntheticPaymentId(row.paymentId);
                const canEditRow = Boolean(studentId.trim()) && !feesRecordingDisabled;
                const checked = selectedReceiptIds.includes(row.rowKey);
                return (
                  <tr key={row.rowKey} className={`transition-colors hover:bg-elev-2 ${checked ? "bg-primary/[0.04]" : ""}`}>
                    <td className="py-3 pl-5 pr-2 align-middle">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleReceiptSelection(row.rowKey)}
                        className="h-4 w-4 rounded border-line-strong accent-primary"
                        aria-label={`Select ${row.feeTypeName} for receipt print`}
                      />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-fg-muted tabular-nums">
                      {formatReceiptTransactionDate(row.createdAt)}
                    </td>
                    <td className="break-words px-3 py-3 font-medium leading-snug text-fg">{row.feeTypeName}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-fg-muted">{formatPaymentMethod(row.method)}</td>
                    <td className="hidden break-words px-3 py-3 text-fg-muted md:table-cell">
                      {isOfflinePaymentGateway(row.method) ? row.collectedByName || "—" : "—"}
                    </td>
                    <td className="hidden break-all px-3 py-3 font-mono text-xs text-fg-muted lg:table-cell">
                      {row.transactionId && row.transactionId.trim() && row.transactionId !== "N/A"
                        ? row.transactionId
                        : "—"}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone="green">{row.status || "Paid"}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-fg tabular-nums">
                      ₹{row.amount.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      <div className="flex justify-end gap-0.5">
                        <button
                          type="button"
                          onClick={() => handlePrintReceipt(row)}
                          disabled={printingId === row.rowKey}
                          className={ROW_BTN}
                          title="Print receipt"
                          aria-label="Print receipt"
                        >
                          <Printer size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(payment)}
                          disabled={!canEditRow}
                          className={ROW_BTN}
                          title={synthetic ? "Edit fee amount" : "Edit payment"}
                          aria-label={synthetic ? "Edit fee amount" : "Edit payment"}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmDelete(payment)}
                          disabled={!canEditRow || deletingId === row.paymentId}
                          className={`${ROW_BTN} hover:!bg-red-500/10 hover:!text-red-600`}
                          title={synthetic ? "Remove fee" : "Delete payment"}
                          aria-label={synthetic ? "Remove fee" : "Delete payment"}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <FeePaymentReceiptTemplate ref={receiptRef} data={receiptData} />

      {editing ? (
        <EditPaymentDialog
          editing={editing}
          editAmount={editAmount}
          onEditAmountChange={setEditAmount}
          editRef={editRef}
          onEditRefChange={setEditRef}
          editGateway={editGateway}
          onEditGatewayChange={setEditGateway}
          editDate={editDate}
          onEditDateChange={setEditDate}
          saving={saving}
          onClose={closeEdit}
          onSave={() => void saveEdit()}
        />
      ) : null}
    </section>
  );
};

const ROW_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-3 hover:text-fg disabled:cursor-not-allowed disabled:opacity-40";
