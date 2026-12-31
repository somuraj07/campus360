"use client";

import { History, TrendingDown, TrendingUp } from "lucide-react";
import type { AuditRecord } from "./types";
import { categoryToLabel } from "./types";

export default function PerformanceHistory({ records }: { records: AuditRecord[] }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-fg-subtle">
        <History size={14} aria-hidden />
        History · {records.length} record{records.length === 1 ? "" : "s"}
      </p>
      {records.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-fg-subtle">No records this year.</p>
      ) : (
        <ul className="divide-y divide-line-subtle overflow-hidden rounded-xl border border-line bg-surface">
          {records.map((r) => {
            const good = r.scoreImpact >= 0;
            return (
              <li key={r.id} className="flex items-start gap-3 px-4 py-3">
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    good ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-red-500/10 text-red-700 dark:text-red-300"
                  }`}
                  aria-hidden
                >
                  {good ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                    <span className="font-medium text-fg">{categoryToLabel(r.category, r.customCategory)}</span>
                    <span className="text-xs text-fg-subtle">
                      {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      {r.createdBy?.name ? ` · by ${r.createdBy.name}` : ""}
                    </span>
                  </p>
                  {r.description ? <p className="mt-0.5 text-sm text-fg-muted">{r.description}</p> : null}
                </div>
                <span
                  className={`shrink-0 text-sm font-semibold tabular-nums ${
                    good ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"
                  }`}
                >
                  {good ? `+${r.scoreImpact}` : r.scoreImpact}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
