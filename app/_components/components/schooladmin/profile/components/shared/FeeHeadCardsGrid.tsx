import { Pencil, Trash2 } from "lucide-react";
import { formatRupee } from "@/lib/formatRupee";
import { Badge, btnClass } from "../../../../common/ui";
import { baseComponentIndexFromHead, type HeadCard } from "./feesBreakdownHelpers";

export function FeeHeadCardsGrid({
  headCards,
  headsLoading,
  classId,
  deletingExtraId,
  baseHeadBusyKey,
  baseStructureMutating,
  feesRecordingDisabled,
  onEditExtra,
  onDeleteExtra,
  onEditBase,
  onDeleteBase,
  onRecordPayment,
}: {
  headCards: HeadCard[];
  headsLoading: boolean;
  classId?: string | null;
  deletingExtraId: string | null;
  baseHeadBusyKey: string | null;
  baseStructureMutating: boolean;
  feesRecordingDisabled?: boolean;
  onEditExtra: (h: HeadCard) => void;
  onDeleteExtra: (h: HeadCard) => void;
  onEditBase: (h: HeadCard) => void;
  onDeleteBase: (h: HeadCard) => void;
  onRecordPayment: (h: HeadCard) => void;
}) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-fg">Fee heads</h3>
        {headsLoading ? <p className="text-xs text-fg-subtle">Loading heads…</p> : null}
      </div>
      {headCards.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {headCards.map((h) => {
            const pct = h.amount > 0 ? Math.min(100, Math.round((h.paid / h.amount) * 100)) : 0;
            const isExtra = Boolean(h.extraFeeId);
            const isBase = !isExtra && Boolean(classId) && baseComponentIndexFromHead(h) !== null;
            const busy = isExtra
              ? deletingExtraId === h.extraFeeId
              : baseHeadBusyKey === h.key || baseStructureMutating;
            return (
              <div key={h.key} className="flex min-h-[9rem] flex-col rounded-xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 break-words text-[13px] font-medium text-fg-muted">{h.label}</p>
                  {isExtra || isBase ? (
                    <div className="-mr-1.5 -mt-1.5 flex shrink-0 items-center">
                      <button
                        type="button"
                        title={
                          isExtra
                            ? "Edit this fee head (applies to everyone in scope for school/class fees)"
                            : "Edit class fee head (updates the global fee structure for every student in this class)"
                        }
                        aria-label={`Edit ${h.label}`}
                        disabled={busy}
                        onClick={() => (isExtra ? onEditExtra(h) : onEditBase(h))}
                        className={ICON_BTN}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        title={
                          isExtra
                            ? h.canDeleteExtra
                              ? "Remove this student-only extra fee"
                              : "Remove this fee head (school/class/section — affects all students in scope)"
                            : "Remove class fee head from the class structure (affects every student in this class)"
                        }
                        aria-label={`Remove ${h.label}`}
                        disabled={busy}
                        onClick={() => (isExtra ? onDeleteExtra(h) : onDeleteBase(h))}
                        className={`${ICON_BTN} hover:!bg-red-500/10 hover:!text-red-600`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ) : null}
                </div>
                <p className="mt-1 text-xl font-semibold tracking-tight text-fg tabular-nums">₹{formatRupee(h.amount)}</p>
                <span className="mt-2.5 block h-1.5 w-full overflow-hidden rounded-full bg-elev-3">
                  <span
                    className={`block h-full rounded-full ${pct >= 100 ? "bg-emerald-500" : "bg-primary"}`}
                    style={{ width: `${pct}%` }}
                  />
                </span>
                <p className="mt-1.5 flex justify-between gap-2 text-xs tabular-nums">
                  <span className="text-fg-subtle">Paid ₹{formatRupee(h.paid)}</span>
                  <span className={h.due > 0 ? "font-medium text-red-700 dark:text-red-400" : "text-fg-subtle"}>
                    Due ₹{formatRupee(h.due)}
                  </span>
                </p>
                <div className="mt-auto pt-3">
                  {h.due > 0 ? (
                    <button
                      type="button"
                      disabled={feesRecordingDisabled}
                      onClick={() => onRecordPayment(h)}
                      className={`${btnClass("secondary", "sm")} w-full`}
                    >
                      Record payment
                    </button>
                  ) : (
                    <Badge tone="green" dot>
                      Fully paid
                    </Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-fg-subtle">
          No fee heads assigned yet. Use <span className="font-medium text-fg">Assign from catalog</span> to add some.
        </div>
      )}
    </div>
  );
}

const ICON_BTN =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-2 hover:text-fg disabled:cursor-not-allowed disabled:opacity-40";
