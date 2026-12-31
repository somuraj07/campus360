export type RankedBarRow = { key: string; label: string; value: number; display?: string; sub?: string };

/**
 * Horizontal bars, one hue, value labelled at the end. Optional dashed reference marker (e.g. the
 * school average) so each bar reads as "above / below". Rows the caller flags with `muted` drop to
 * a lighter tint (emphasis, not a second colour).
 */
export function RankedBars({
  rows,
  max,
  reference,
  colour = "var(--primary)",
  isMuted,
  emptyText = "No data yet",
}: {
  rows: RankedBarRow[];
  max?: number;
  reference?: { value: number; label: string };
  colour?: string;
  isMuted?: (row: RankedBarRow) => boolean;
  emptyText?: string;
}) {
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-fg-subtle">{emptyText}</p>;
  const top = Math.max(max ?? 0, ...rows.map((r) => r.value), reference?.value ?? 0, 1);
  const refPct = reference ? (reference.value / top) * 100 : null;

  return (
    <div className="relative">
      {reference && refPct !== null ? (
        <div className="mb-2 flex justify-end text-[11px] text-fg-subtle">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 border-l-2 border-dashed border-fg-subtle" aria-hidden />
            {reference.label}
          </span>
        </div>
      ) : null}
      <ul className="space-y-2.5">
        {rows.map((row) => {
          const pct = Math.max(0, (row.value / top) * 100);
          const muted = isMuted?.(row) ?? false;
          return (
            <li key={row.key} className="group grid grid-cols-[minmax(5.5rem,9rem)_minmax(0,1fr)_auto] items-center gap-3" title={`${row.label}: ${row.display ?? row.value}`}>
              <span className="truncate text-[13px] text-fg-muted group-hover:text-fg">{row.label}</span>
              <span className="relative block h-2.5 rounded-full bg-elev-3">
                <span
                  className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700"
                  style={{ width: `${pct}%`, background: colour, opacity: muted ? 0.45 : 1 }}
                />
                {refPct !== null ? (
                  <span className="absolute -inset-y-1 border-l-2 border-dashed border-fg-subtle" style={{ left: `${refPct}%` }} aria-hidden />
                ) : null}
              </span>
              <span className="min-w-[3.5rem] text-right text-[13px] font-semibold text-fg tabular-nums">
                {row.display ?? row.value}
                {row.sub ? <span className="block text-[11px] font-normal text-fg-subtle">{row.sub}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
