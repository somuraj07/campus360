export function StatPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "sky" | "lime" | "amber" | "ok";
}) {
  const toneClass =
    tone === "lime"
      ? "border-primary/30 bg-primary/5 text-primary"
      : tone === "amber"
        ? "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200"
        : "border-line bg-surface text-fg";
  return (
    <div className={`min-w-[4.5rem] rounded-lg border px-3 py-1.5 ${toneClass}`}>
      <div className="text-[11px] text-fg-subtle">{label}</div>
      <div className="text-base font-semibold tabular-nums">{value}</div>
    </div>
  );
}
