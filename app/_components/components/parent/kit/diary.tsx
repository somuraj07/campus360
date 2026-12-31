"use client";

/**
 * Parent portal design kit — "school diary".
 *
 * The page stays quiet (tinted neutrals, one accent); the richness lives in a few paper objects from a
 * child's school life: the student ID card, calendar leaves, ruled sheets and the rubber stamp.
 * The stamp is the portal's signature and is reserved for finished states (Paid, Present, Submitted…).
 *
 * `DiaryPage`/`DiaryHeader`/`Sheet`/`StatSheet`/`Stat` take the same props as the shared kit's
 * `SaPage`/`SaPageHeader`/`Panel`/`KpiGrid`/`KpiCard`, so a tab can move over by changing its imports.
 * Colours are theme tokens only, so each school's brand (and dark mode) carries through.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

/* ─────────────────────────── Page ─────────────────────────── */

export function DiaryPage({ children }: { children: ReactNode }) {
  return <div className="diary-enter mx-auto w-full max-w-[1320px] space-y-6 pb-12 sm:space-y-8">{children}</div>;
}

export function DiaryHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-[13px] font-medium text-accent-fg">{eyebrow}</p>}
        <h1 className="font-display text-[30px] font-medium leading-[1.1] tracking-tight text-fg sm:text-[40px]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-fg-muted sm:text-[15px]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 md:justify-end">{actions}</div>}
    </header>
  );
}

/* ─────────────────────────── Sheet (paper panel) ─────────────────────────── */

export function Sheet({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className = "",
  bodyClassName = "p-4 sm:p-6",
}: {
  title?: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-line bg-elev-1 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            {title && (
              <h2 className="flex items-center gap-2 font-display text-[19px] font-medium leading-tight tracking-tight text-fg">
                {Icon && <Icon size={17} strokeWidth={1.75} className="shrink-0 text-fg-subtle" aria-hidden />}
                <span className="min-w-0 truncate">{title}</span>
              </h2>
            )}
            {description && <p className="mt-1 text-[13px] text-fg-subtle">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/* ─────────────────────────── Figures ─────────────────────────── */

export type StatTone = "navy" | "gold" | "sky" | "green" | "red";

const DOT: Record<StatTone, string | null> = {
  navy: null,
  sky: null,
  gold: "bg-accent",
  green: "bg-success",
  red: "bg-danger",
};

/** One sheet of figures split by hairlines — 2 across on phones, 4 on desktop (`cols={2}` keeps it 2×2). */
export function StatSheet({ children, className = "", cols = 4 }: { children: ReactNode; phoneCols?: 1 | 2; className?: string; cols?: 2 | 4 }) {
  const wide = cols === 4 ? "lg:grid-cols-4 lg:[&>*:nth-child(n+2)]:border-l lg:[&>*:nth-child(-n+4)]:border-t-0" : "";
  return (
    <div
      className={`grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-elev-1 [&>*]:border-line [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t ${wide} ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * A label, a big figure and a line of context. `tone` shows as a small status dot (only when it
 * means something); `href` makes the whole cell the way into that page.
 */
export function Stat({
  label,
  value,
  hint,
  tone = "navy",
  href,
  stamp,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Accepted for drop-in compatibility with KpiCard; figures don't carry icons here. */
  icon?: LucideIcon;
  tone?: StatTone;
  href?: string;
  /** Shown in place of the hint line — a finished state earns the stamp. */
  stamp?: ReactNode;
}) {
  const dot = DOT[tone];
  const body = (
    <>
      <p className="flex items-center gap-2 text-[13px] text-fg-subtle">
        {dot && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden />}
        <span className="min-w-0 truncate">{label}</span>
        {href && (
          <ChevronRight
            size={15}
            className="ml-auto shrink-0 text-fg-faint transition-[transform,color] duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
            aria-hidden
          />
        )}
      </p>
      <p className="mt-2 truncate font-display text-[30px] font-medium leading-none tracking-tight text-fg tabular-nums sm:text-[36px]">
        {value}
      </p>
      {stamp ? <div className="mt-3 pl-1">{stamp}</div> : hint ? <div className="mt-2 text-xs leading-snug text-fg-subtle">{hint}</div> : null}
    </>
  );
  if (href) {
    return (
      <Link
        href={href}
        aria-label={label}
        className="group block min-w-0 p-4 outline-none transition-colors duration-150 hover:bg-elev-2 focus-visible:bg-elev-2 sm:p-6"
      >
        {body}
      </Link>
    );
  }
  return <div className="min-w-0 p-4 sm:p-6">{body}</div>;
}

/** Thin progress bar. One hue; `tone` only switches to a semantic colour when the value means it. */
export function Meter({ pct, tone = "primary", className = "" }: { pct: number; tone?: "primary" | "success" | "danger" | "accent"; className?: string }) {
  const fill = { primary: "bg-primary", success: "bg-success", danger: "bg-danger", accent: "bg-accent" }[tone];
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-elev-3 ${className}`}>
      <div className={`h-full origin-left rounded-full ${fill}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

/* ─────────────────────────── Signature: the rubber stamp ─────────────────────────── */

const STAMP_TONE = {
  green: "text-success",
  red: "text-danger",
  ink: "text-primary",
  gold: "text-accent-fg",
} as const;

export function Stamp({
  children,
  tone = "green",
  size = "md",
  className = "",
}: {
  children: ReactNode;
  tone?: keyof typeof STAMP_TONE;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <span className={`diary-stamp ${STAMP_TONE[tone]} ${className}`} data-size={size}>
      {children}
    </span>
  );
}

/** A grade letter ringed in pen, the way a teacher marks the top of a paper. */
export function GradeCircle({ grade, size = 96 }: { grade: string; size?: number }) {
  return (
    <span className="relative flex shrink-0 items-center justify-center text-primary" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
        <path d="M54 7 C82 5 96 27 94 52 C92 79 70 95 46 94 C21 92 5 72 7 47 C10 22 31 6 60 10" />
      </svg>
      <span className="font-display font-medium leading-none text-fg" style={{ fontSize: size * 0.4 }}>
        {grade}
      </span>
    </span>
  );
}

/* ─────────────────────────── Calendar leaf ─────────────────────────── */

/**
 * A tear-off desk-calendar leaf for anything with a date (events, exams, due dates, leave).
 * `muted` is for dates that have passed or are done.
 */
export function CalendarLeaf({
  date,
  locale,
  top,
  bottom,
  muted = false,
  size = "md",
}: {
  date?: Date | null;
  locale?: string;
  /** Overrides for when there is no real date ("TBD") or the label is custom ("Today"). */
  top?: string;
  bottom?: string;
  muted?: boolean;
  size?: "sm" | "md";
}) {
  const valid = date && !Number.isNaN(date.getTime()) ? date : null;
  const month = top ?? (valid ? valid.toLocaleDateString(locale, { month: "short" }) : "—");
  const day = bottom ?? (valid ? String(valid.getDate()) : "");
  const dims = size === "sm" ? "h-11 w-11" : "h-[52px] w-[52px]";
  return (
    <span className={`flex ${dims} shrink-0 flex-col overflow-hidden rounded-[10px] border border-line bg-surface text-center`} aria-hidden>
      <span
        className={`flex h-[18px] shrink-0 items-center justify-center px-1 text-[10px] font-semibold leading-none ${
          muted ? "bg-elev-3 text-fg-subtle" : "bg-primary text-on-primary"
        }`}
      >
        <span className="truncate">{month}</span>
      </span>
      <span
        className={`flex flex-1 items-center justify-center font-display font-medium leading-none tabular-nums ${
          size === "sm" ? "text-[17px]" : "text-[21px]"
        } ${muted ? "text-fg-subtle" : "text-fg"}`}
      >
        {day}
      </span>
    </span>
  );
}

/* ─────────────────────────── Student ID card ─────────────────────────── */

function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?"
  );
}

/** Bars derived from the admission number, so every child's card carries its own code. */
function Barcode({ value }: { value: string }) {
  const seed = value || "0000";
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (let i = 0; i < 22; i++) {
    const code = seed.charCodeAt(i % seed.length) + i * 7;
    const w = 1 + (code % 3);
    const gap = 1 + ((code >> 2) % 2);
    bars.push({ x, w });
    x += w + gap;
  }
  return (
    <svg viewBox={`0 0 ${x} 24`} className="h-7 w-[72px] shrink-0" preserveAspectRatio="none" aria-hidden>
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={24} fill="currentColor" />
      ))}
    </svg>
  );
}

/**
 * The child's school ID card, in the school's own colours — the hero object of the portal.
 * Purely presentational: every field is optional and falls back quietly.
 */
export function StudentIdCard({
  name,
  photoUrl,
  classLabel,
  rollNo,
  admissionNo,
  academicYear,
  schoolName,
  logoUrl,
  status,
  className = "",
}: {
  name: string;
  photoUrl?: string | null;
  classLabel?: string | null;
  rollNo?: string | null;
  admissionNo?: string | null;
  academicYear?: string | null;
  schoolName?: string | null;
  logoUrl?: string | null;
  status?: string | null;
  className?: string;
}) {
  const { t } = useParentT();
  const line = [classLabel ? t("common.class", { c: classLabel }) : null, rollNo ? t("profile.roll", { r: rollNo }) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <article
      aria-label={t("id.card")}
      className={`diary-idcard relative isolate w-full max-w-[420px] overflow-hidden rounded-[20px] bg-primary text-on-primary ${className}`}
    >
      {/* Guilloche rings, like the security print on a real card. */}
      <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -right-20 -top-24 -z-10 h-72 w-72 opacity-[0.1]" fill="none" stroke="currentColor">
        {[30, 44, 58, 72, 86, 100].map((r) => (
          <circle key={r} cx="100" cy="100" r={r} strokeWidth="1" />
        ))}
      </svg>

      {/* Lanyard slot */}
      <span aria-hidden className="absolute left-1/2 top-3 h-2 w-12 -translate-x-1/2 rounded-full bg-black/30 shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)]" />

      <header className="flex items-center gap-3 px-5 pt-8 sm:px-6">
        {logoUrl ? (
          <img src={logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain p-0.5" />
        ) : (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-on-primary/15 text-xs font-semibold">
            {initialsOf(schoolName || t("id.school"))}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">{schoolName || t("id.school")}</p>
          <p className="truncate text-[11px] leading-tight opacity-75">{t("id.card")}</p>
        </div>
      </header>

      <div className="flex items-center gap-4 px-5 pb-5 pt-5 sm:px-6">
        {photoUrl?.trim() ? (
          <img src={photoUrl} alt="" className="h-[104px] w-[84px] shrink-0 rounded-xl object-cover ring-2 ring-on-primary/70" />
        ) : (
          <span className="flex h-[104px] w-[84px] shrink-0 items-center justify-center rounded-xl bg-on-primary/15 font-display text-[32px] font-medium ring-2 ring-on-primary/40">
            {initialsOf(name)}
          </span>
        )}
        <div className="min-w-0">
          <p className="font-display text-[26px] font-medium leading-[1.1] tracking-tight sm:text-[28px]">{name}</p>
          {line && <p className="mt-1.5 text-[13px] opacity-85">{line}</p>}
          {status && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] opacity-85">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
              {status}
            </p>
          )}
        </div>
      </div>

      <footer className="flex items-end justify-between gap-4 border-t-4 border-accent bg-black/15 px-5 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="text-[10px] leading-tight opacity-70">{t("profile.f.admNo")}</p>
          <p className="truncate font-mono text-[13px] font-medium leading-snug">{admissionNo || "—"}</p>
        </div>
        {academicYear && (
          <div className="min-w-0">
            <p className="text-[10px] leading-tight opacity-70">{t("id.year")}</p>
            <p className="truncate font-mono text-[13px] font-medium leading-snug">{academicYear}</p>
          </div>
        )}
        <Barcode value={admissionNo || name} />
      </footer>
    </article>
  );
}
