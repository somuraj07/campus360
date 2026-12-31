import type { ReactNode } from "react";
import { BadgePercent } from "lucide-react";
import { formatRupee } from "@/lib/formatRupee";
import { DISCOUNT_HEAD_OVERALL_KEY } from "../ModifyFeeModal";
import type { DiscountApprovalSummary } from "./feesBreakdownHelpers";

type ApprovalUi = {
  label: string;
  chip: string;
  border: string;
  bg: string;
  text: string;
  dot: string;
} | null;

export function FeeSummaryCards({
  displayTotalAmount,
  displayPreDiscountTotal,
  raisedDiscountAmount,
  discountAmount,
  approvalUi,
  approvalState,
  discountFeeHeadLabel,
  discountFeeHeadKey,
  discountRemarks,
  displayAmountPaid,
  paidPercentage,
  displayRemainingAmount,
  previousYearRemainingAmount,
}: {
  displayTotalAmount: number;
  displayPreDiscountTotal: number;
  raisedDiscountAmount: number | null;
  discountAmount: number;
  approvalUi: ApprovalUi;
  approvalState: DiscountApprovalSummary[];
  discountFeeHeadLabel?: string | null;
  discountFeeHeadKey?: string | null;
  discountRemarks?: string | null;
  displayAmountPaid: number;
  paidPercentage: number;
  displayRemainingAmount: number;
  previousYearRemainingAmount: number;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(paidPercentage)));
  const discountShown = raisedDiscountAmount ?? discountAmount;
  const headLabel = discountFeeHeadLabel?.trim()
    ? discountFeeHeadLabel
    : discountFeeHeadKey?.trim()
      ? discountFeeHeadKey.trim() === DISCOUNT_HEAD_OVERALL_KEY
        ? "Overall / consolidated"
        : discountFeeHeadKey
      : null;
  const showDiscountStrip =
    discountShown > 0 || Boolean(approvalUi) || Boolean(headLabel) || Boolean(discountRemarks?.trim());

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Current year fees" value={`₹${formatRupee(displayTotalAmount)}`}>
          {discountShown > 0 ? (
            <>
              <span className="line-through">₹{formatRupee(displayPreDiscountTotal)}</span> before discount
            </>
          ) : (
            "No discount applied"
          )}
        </Tile>
        <Tile label="Paid" value={`₹${formatRupee(displayAmountPaid)}`}>
          <span className="mb-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-elev-3">
            <span className="block h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
          </span>
          {pct}% of current year
        </Tile>
        <Tile
          label="Due"
          value={`₹${formatRupee(displayRemainingAmount)}`}
          valueClass={displayRemainingAmount > 0 ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}
        >
          {displayRemainingAmount > 0 ? `${100 - pct}% pending` : "All cleared"}
        </Tile>
        <Tile
          label="Previous year due"
          value={`₹${formatRupee(previousYearRemainingAmount)}`}
          valueClass={previousYearRemainingAmount > 0 ? "text-amber-700 dark:text-amber-400" : undefined}
        >
          Tracked separately from current fees
        </Tile>
      </div>

      {showDiscountStrip ? (
        <div className="rounded-xl border border-line bg-surface px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="inline-flex items-center gap-2 font-semibold text-fg">
              <BadgePercent size={15} className="text-accent-fg" aria-hidden />
              {raisedDiscountAmount != null ? "Raised discount" : "Discount"} ₹{formatRupee(discountShown)}
            </span>
            {approvalUi ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${approvalUi.border} ${approvalUi.bg} ${approvalUi.text}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${approvalUi.dot}`} />
                {approvalUi.label}
              </span>
            ) : null}
            {headLabel ? (
              <span className="text-xs text-fg-muted">
                <span className="text-fg-subtle">Head:</span> {headLabel}
              </span>
            ) : null}
            {discountRemarks?.trim() ? (
              <span className="min-w-0 text-xs text-fg-muted">
                <span className="text-fg-subtle">Remarks:</span> {discountRemarks}
              </span>
            ) : null}
          </div>
          {approvalState.length > 1 ? (
            <ol className="mt-3 space-y-1 border-t border-line-subtle pt-2.5">
              {approvalState.map((approval, index) => {
                const statusStyle =
                  approval.status === "PENDING"
                    ? "text-sky-700 dark:text-sky-300"
                    : approval.status === "REJECTED"
                      ? "text-red-700 dark:text-red-300"
                      : "text-emerald-700 dark:text-emerald-300";
                return (
                  <li key={approval.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="min-w-0 truncate text-fg-muted">
                      #{index + 1} {approval.discountFeeHeadLabel || "Discount"}
                    </span>
                    <span className={`shrink-0 font-semibold tabular-nums ${statusStyle}`}>
                      {approval.status} · ₹{formatRupee(approval.discountFixedAmount ?? 0)}
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Tile({
  label,
  value,
  valueClass = "text-fg",
  children,
}: {
  label: string;
  value: string;
  valueClass?: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-[13px] font-medium text-fg-subtle">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tracking-tight tabular-nums ${valueClass}`}>{value}</p>
      {children ? <div className="mt-2 text-xs text-fg-subtle">{children}</div> : null}
    </div>
  );
}
