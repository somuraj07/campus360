"use client";

/** Themed tooltip body for recharts (`<Tooltip content={<ChartTooltip format={…} />} />`). */
export function ChartTooltip({
  active,
  payload,
  label,
  format = (v: number) => v.toLocaleString("en-IN"),
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string; dataKey?: string | number }>;
  label?: string | number;
  format?: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      {label !== undefined ? <p className="mb-1 font-semibold text-fg">{label}</p> : null}
      {payload.map((p) => (
        <p key={String(p.dataKey ?? p.name)} className="flex items-center gap-2 text-fg-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} aria-hidden />
          <span className="tabular-nums text-fg">{format(Number(p.value ?? 0))}</span>
        </p>
      ))}
    </div>
  );
}
