import { History, Undo2 } from "lucide-react";
import { formatRupee } from "@/lib/formatRupee";
import { Badge, EmptyState, Panel, btnClass } from "../../../../common/ui";
import { fmtBulkEditDate as fmtDate, type HistoryRow } from "./bulkFeeEditTypes";

/** Past bulk fee edits, each undoable while still applied. */
export function BulkFeeHistory({
  history,
  busy,
  onUndo,
}: {
  history: HistoryRow[];
  busy: boolean;
  onUndo: (h: HistoryRow) => void;
}) {
  return (
    <Panel title="Recent bulk edits" description="Each one can be undone" icon={History} bodyClassName="p-0">
      {history.length === 0 ? (
        <EmptyState icon={History} title="No bulk edits yet" />
      ) : (
        <ul className="divide-y divide-line-subtle">
          {history.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
              <div className="min-w-0">
                <p className="text-fg">
                  <span className="font-semibold">{h.headName}</span> → ₹{formatRupee(h.amount)} for{" "}
                  {h.studentCount} student{h.studentCount === 1 ? "" : "s"}
                  <span className="ml-2 text-fg-subtle tabular-nums">
                    ({h.totalDelta >= 0 ? "+" : "−"}₹{formatRupee(Math.abs(h.totalDelta))})
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-fg-subtle">
                  {h.actorName ?? "unknown"} · {fmtDate(h.createdAt)}
                  {h.status === "UNDONE"
                    ? ` · undone ${h.undoneAt ? fmtDate(h.undoneAt) : ""}${h.undoneByName ? ` by ${h.undoneByName}` : ""}`
                    : ""}
                </p>
              </div>
              {h.status === "APPLIED" ? (
                <button type="button" onClick={() => onUndo(h)} disabled={busy} className={btnClass("secondary", "sm")}>
                  <Undo2 size={14} />
                  Undo
                </button>
              ) : (
                <Badge tone="gold">Undone</Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
