/** Locale-aware date helpers for the parent portal (pair with `useParentT().locale`). */

export function relativeTime(value: Date | string, locale: string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const diffSec = Math.round((d.getTime() - Date.now()) / 1000);
  if (!Number.isFinite(diffSec)) return "";
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const abs = Math.abs(diffSec);
  if (abs < 60) return rtf.format(diffSec, "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86400 * 7) return rtf.format(Math.round(diffSec / 86400), "day");
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}

/** Weekday name for 0 (Sunday) … 6 (Saturday). */
export function weekdayName(day: number, locale: string, style: "long" | "short" = "long"): string {
  // 2023-01-01 was a Sunday.
  return new Date(2023, 0, 1 + day).toLocaleDateString(locale, { weekday: style });
}

export function monthYear(d: Date, locale: string): string {
  return d.toLocaleDateString(locale, { month: "long", year: "numeric" });
}

export function shortDate(value: string | Date | null | undefined, locale: string, withYear = false): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}
