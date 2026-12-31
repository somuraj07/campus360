/** A single-value ring gauge (0–100%). The number is the point; the ring is supporting context. */
export function RingMeter({
  value,
  label,
  hint,
  colour = "var(--primary)",
  size = 112,
}: {
  value: number | null;
  label: string;
  hint?: string;
  colour?: string;
  size?: number;
}) {
  const pct = value === null ? 0 : Math.max(0, Math.min(100, value));
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <figure className="flex flex-col items-center text-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--elev-3)" strokeWidth={stroke} />
          {value !== null ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={colour}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${(pct / 100) * c} ${c}`}
              className="transition-[stroke-dasharray] duration-700"
            />
          ) : null}
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tracking-tight text-fg tabular-nums">{value === null ? "—" : `${pct}%`}</span>
        </span>
      </div>
      <figcaption className="mt-2">
        <span className="block text-sm font-medium text-fg">{label}</span>
        {hint ? <span className="block text-xs text-fg-subtle">{hint}</span> : null}
      </figcaption>
    </figure>
  );
}
