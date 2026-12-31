import type { SelectedHead } from "./useOfflinePaymentFormState";

export function OfflinePaymentFeeHeadsList({
  headOptions,
  selectedHeads,
  dueByKey,
  studentId,
  getHeadKey,
  onToggleHead,
}: {
  headOptions: Array<{ key: string; label: string; head: SelectedHead }>;
  selectedHeads: SelectedHead[];
  dueByKey: Map<string, number>;
  studentId: string;
  getHeadKey: (head: SelectedHead) => string;
  onToggleHead: (head: SelectedHead) => void;
}) {
  if (headOptions.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-fg-subtle">
        Pick a class and student to load their fee heads.
      </p>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {headOptions.map((h) => {
        const checked = selectedHeads.some((x) => getHeadKey(x) === h.key);
        const due = dueByKey.get(h.key) ?? 0;
        return (
          <label
            key={h.key}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
              checked ? "border-primary bg-primary/5" : "border-line bg-surface hover:bg-elev-2"
            } ${!studentId ? "cursor-not-allowed opacity-60" : ""}`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggleHead(h.head)}
              className="h-4 w-4 shrink-0 rounded border-line-strong accent-primary"
              disabled={!studentId}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-fg">{h.label}</span>
              <span className={`mt-0.5 block text-xs tabular-nums ${due > 0 ? "text-fg-muted" : "text-fg-subtle"}`}>
                {due > 0 ? `₹${Math.round(due).toLocaleString("en-IN")} due` : "Nothing due"}
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
