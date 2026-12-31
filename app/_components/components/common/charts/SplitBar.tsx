export type SplitSegment = { key: string; label: string; value: number; colour: string };

/** One 100% bar split into a few parts, with a labelled legend underneath (values + share). */
export function SplitBar({ segments, format = (n: number) => n.toLocaleString("en-IN") }: { segments: SplitSegment[]; format?: (n: number) => string }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  return (
    <div>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-elev-3" role="img" aria-label={segments.map((s) => `${s.label} ${format(s.value)}`).join(", ")}>
        {total > 0
          ? segments
              .filter((s) => s.value > 0)
              .map((s) => <span key={s.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(s.value / total) * 100}%`, background: s.colour }} />)
          : null}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {segments.map((s) => (
          <div key={s.key} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs text-fg-subtle">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.colour }} aria-hidden />
              {s.label}
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-fg tabular-nums">
              {format(s.value)}
              <span className="ml-1 text-xs font-normal text-fg-subtle">{total > 0 ? `${Math.round((s.value / total) * 100)}%` : "—"}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
