"use client";

import type { CSSProperties } from "react";
import { BookOpen, CalendarDays, LayoutDashboard, LogOut, Users, Wallet } from "lucide-react";
import { previewTokens, themeDataAttributes, type SchoolThemeConfig, type ThemeMode } from "@/lib/school/schoolTheme";

/**
 * A miniature portal rendered with the school's real tokens and style switches — the same CSS rules
 * the live portals use (data-card-style etc. in globals.css), scoped to this box.
 * Uses only token-based classes (no `dark:` variants) so it renders correctly inside either theme.
 */
export function BrandPreview({
  config,
  mode,
  schoolName,
  logoUrl,
}: {
  config: SchoolThemeConfig;
  mode: ThemeMode;
  schoolName: string;
  logoUrl: string | null;
}) {
  const style = previewTokens(config, mode) as unknown as CSSProperties;
  const nav = [
    { icon: LayoutDashboard, label: "Dashboard", active: true },
    { icon: Users, label: "Students" },
    { icon: Wallet, label: "Fees" },
    { icon: CalendarDays, label: "Timetable" },
    { icon: BookOpen, label: "Exams" },
  ];
  const initials = schoolName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

  return (
    <div
      {...themeDataAttributes(config)}
      data-theme={mode}
      style={{ ...style, colorScheme: mode }}
      className="relative isolate overflow-hidden rounded-xl border border-line text-fg"
    >
      <div className="app-backdrop absolute inset-0 -z-10 bg-canvas" aria-hidden />
      <div className="flex min-h-[340px] text-[12px]">
        {/* Sidebar */}
        <aside className="flex w-40 shrink-0 flex-col bg-sidebar p-2.5 text-sidebar-fg">
          <div className="flex items-center gap-2 border-b border-sidebar-line pb-2.5">
            {config.showSchoolBrand && logoUrl ? (
              <img src={logoUrl} alt="" className="h-7 w-7 rounded-md bg-white object-contain p-0.5" />
            ) : (
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-[10px] font-bold text-on-accent">
                {config.showSchoolBrand ? initials : "RS"}
              </span>
            )}
            <span className="line-clamp-2 text-[11px] font-semibold leading-tight">
              {config.showSchoolBrand ? schoolName : "RS Solutions"}
            </span>
          </div>
          <nav className="mt-2.5 space-y-0.5">
            {nav.map(({ icon: Icon, label, active }) => (
              <span
                key={label}
                className={`relative flex items-center gap-2 rounded-md px-2 py-1.5 ${
                  active ? "bg-sidebar-active font-semibold text-sidebar-fg" : "text-sidebar-muted"
                }`}
              >
                {active ? <span className="absolute inset-y-1 left-0 w-[3px] rounded-r-full bg-accent" /> : null}
                <Icon size={13} className={active ? "text-accent" : ""} />
                {label}
              </span>
            ))}
          </nav>
          <span className="mt-auto flex items-center gap-2 px-2 py-1.5 text-sidebar-danger">
            <LogOut size={13} />
            Log out
          </span>
        </aside>

        {/* Main */}
        <div className="min-w-0 flex-1 space-y-2.5 p-3">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-accent-fg">Academics</p>
            <p className="text-[15px] font-semibold text-fg">Dashboard</p>
            <p className="text-[10px] text-fg-subtle">Good morning — here&apos;s today at a glance</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Students", "1,248"],
              ["Present", "94%"],
              ["Collected", "₹8.2L"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-line bg-elev-1 p-2.5">
                <p className="text-[10px] text-fg-subtle">{label}</p>
                <p className="mt-0.5 text-[15px] font-semibold text-fg tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-2xl border border-line bg-elev-1">
            <div className="flex items-center justify-between border-b border-line px-2.5 py-2">
              <span className="font-semibold text-fg">Recent payments</span>
              <span className="text-[10px] font-medium text-primary underline">View all</span>
            </div>
            {[
              ["Aarav Sharma", "₹12,500", true],
              ["Diya Patel", "₹8,000", false],
            ].map(([name, amount, paid]) => (
              <div key={String(name)} className="flex items-center justify-between border-b border-line-subtle px-2.5 py-1.5 last:border-0">
                <span className="text-fg">{name}</span>
                <span className="flex items-center gap-2">
                  <span className="text-fg-muted tabular-nums">{amount}</span>
                  <span
                    className={`rounded-full px-1.5 py-px text-[9px] font-semibold ${
                      paid ? "bg-accent text-on-accent" : "bg-elev-3 text-fg-muted"
                    }`}
                  >
                    {paid ? "Paid" : "Due"}
                  </span>
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-on-primary">Collect fees</span>
            <span className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-fg">Export</span>
            <span className="ml-auto h-7 flex-1 rounded-lg border border-line-strong bg-surface px-2 text-[10px] leading-7 text-fg-faint">
              Search students…
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
