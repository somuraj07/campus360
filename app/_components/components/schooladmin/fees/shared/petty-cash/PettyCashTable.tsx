import { Coins, Pencil, Trash2 } from "lucide-react";
import { Badge, EmptyState, LoadingBlock } from "../../../../common/ui";
import InlinePagination from "../../../schooladmincomponents/InlinePagination";
import type { PettyCashExpense } from "./pettyCashTypes";

export function PettyCashTable({
  loading,
  filteredExpenses,
  paginatedExpenses,
  onEdit,
  onDelete,
  page,
  totalPages,
  onPageChange,
}: {
  loading: boolean;
  filteredExpenses: PettyCashExpense[];
  paginatedExpenses: PettyCashExpense[];
  onEdit: (row: PettyCashExpense) => void;
  onDelete: (row: PettyCashExpense) => void;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (loading) {
    return <LoadingBlock label="Loading petty cash records…" />;
  }

  if (filteredExpenses.length === 0) {
    return <EmptyState icon={Coins} title="No expenses" description="Nothing recorded for this period yet." />;
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
            <tr>
              <th className="px-5 py-2.5">Date</th>
              <th className="px-3 py-2.5">Head of account</th>
              <th className="px-3 py-2.5">Description</th>
              <th className="px-3 py-2.5">Voucher</th>
              <th className="px-3 py-2.5">Type</th>
              <th className="px-3 py-2.5 text-right">Amount</th>
              <th className="px-5 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {paginatedExpenses.map((row) => (
              <tr key={row.id} className="transition-colors hover:bg-elev-2">
                <td className="whitespace-nowrap px-5 py-3 text-fg-muted tabular-nums">
                  {new Date(row.expenseDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </td>
                <td className="px-3 py-3 font-medium text-fg">{row.headOfAccount || row.itemName}</td>
                <td className="max-w-[380px] whitespace-pre-wrap break-words px-3 py-3 text-fg-muted">
                  {row.description || "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-fg">{`VCR-${row.voucherNo}`}</td>
                <td className="px-3 py-3">
                  <Badge tone={(row.paymentType || "CASH") === "ONLINE" ? "sky" : "gold"}>
                    {(row.paymentType || "CASH") === "ONLINE" ? "Online" : "Cash"}
                  </Badge>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-fg tabular-nums">
                  ₹{Number(row.amount).toLocaleString("en-IN")}
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-0.5">
                    <button type="button" onClick={() => onEdit(row)} className={ROW_BTN} title="Edit" aria-label="Edit expense">
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(row)}
                      className={`${ROW_BTN} hover:!bg-red-500/10 hover:!text-red-600`}
                      title="Delete"
                      aria-label="Delete expense"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 ? (
        <div className="border-t border-line px-5 py-3">
          <InlinePagination page={page} totalPages={totalPages} onChange={onPageChange} />
        </div>
      ) : null}
    </>
  );
}

const ROW_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-3 hover:text-fg";
