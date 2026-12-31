export type ButterflyRow = { key: string; label: string; left: number; right: number; total?: number };

/**
 * Two groups compared per row, mirrored around a centre spine (population-pyramid style):
 * left group grows left, right group grows right, both on one shared scale.
 */
export function ButterflyChart({
  rows,
  leftLabel,
  rightLabel,
  leftColour = "var(--series-1)",
  rightColour = "var(--series-2)",
}: {
  rows: ButterflyRow[];
  leftLabel: string;
  rightLabel: string;
  leftColour?: string;
  rightColour?: string;
}) {
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-fg-subtle">No students yet</p>;
  const top = Math.max(1, ...rows.flatMap((r) => [r.left, r.right]));
  return (
    <div>
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,1fr)] items-center text-xs font-medium text-fg-muted">
        <span className="flex items-center justify-end gap-1.5">
          {leftLabel}
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: leftColour }} aria-hidden />
        </span>
        <span />
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: rightColour }} aria-hidden />
          {rightLabel}
        </span>
      </div>
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li
            key={r.key}
            className="group grid grid-cols-[minmax(0,1fr)_5.5rem_minmax(0,1fr)] items-center"
            title={`${r.label}: ${r.left} ${leftLabel.toLowerCase()}, ${r.right} ${rightLabel.toLowerCase()}`}
          >
            <span className="flex items-center justify-end gap-2">
              <span className="text-xs text-fg-muted tabular-nums">{r.left}</span>
              <span className="block h-3.5 rounded-l-[4px] transition-[width] duration-700" style={{ width: `${(r.left / top) * 85}%`, background: leftColour }} />
            </span>
            <span className="truncate px-2 text-center text-xs font-medium text-fg group-hover:text-primary">{r.label}</span>
            <span className="flex items-center gap-2">
              <span className="block h-3.5 rounded-r-[4px] transition-[width] duration-700" style={{ width: `${(r.right / top) * 85}%`, background: rightColour }} />
              <span className="text-xs text-fg-muted tabular-nums">{r.right}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
