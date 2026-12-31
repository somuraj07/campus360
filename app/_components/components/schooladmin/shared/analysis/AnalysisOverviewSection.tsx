"use client";

import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, BookOpen, CalendarCheck, GraduationCap, IndianRupee, TrendingUp, Users } from "lucide-react";
import { KpiCard, KpiGrid, Panel, EmptyState } from "../../../common/ui";
import { RingMeter } from "../../../common/charts/RingMeter";
import { RankedBars } from "../../../common/charts/RankedBars";
import { ChartTooltip } from "../../../common/charts/ChartTooltip";
import type { AnalysisOverview } from "./analysisStatsAndCharts";

/** ₹ in Indian short form: 12,500 · 1.2L · 3.4Cr */
export function inrShort(n: number): string {
  if (n >= 1_00_00_000) return `₹${(n / 1_00_00_000).toFixed(n >= 10_00_00_000 ? 0 : 1)}Cr`;
  if (n >= 1_00_000) return `₹${(n / 1_00_000).toFixed(n >= 10_00_000 ? 0 : 1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

const inrFull = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function AnalysisOverviewSection({ shellLoading, overview }: { shellLoading: boolean; overview: AnalysisOverview }) {
  const { selectedYear: y, monthlyFees, subjects, teachers, attendance } = overview;
  const monthsWithMoney = monthlyFees.filter((m) => m.amount > 0);
  const monthlyAverage = monthsWithMoney.length ? monthsWithMoney.reduce((s, m) => s + m.amount, 0) / monthsWithMoney.length : 0;
  const best = monthsWithMoney.reduce<(typeof monthlyFees)[number] | null>((b, m) => (!b || m.amount > b.amount ? m : b), null);
  const examAvg = overview.avgExamScore;

  return (
    <div className={`space-y-5 ${shellLoading ? "animate-pulse" : ""}`}>
      <KpiGrid>
        <KpiCard label="Fees collected" value={inrShort(overview.feesCollected)} icon={IndianRupee} hint={`Apr ${y} – Mar ${y + 1}`} />
        <KpiCard label="Students" value={overview.totalEnrollment.toLocaleString("en-IN")} icon={Users} tone="sky" hint="Active this year" />
        <KpiCard
          label="Average exam score"
          value={examAvg === null ? "—" : `${examAvg}%`}
          icon={GraduationCap}
          tone="gold"
          hint={examAvg === null ? "No marks entered yet" : `Across ${overview.subjectCount} subject${overview.subjectCount === 1 ? "" : "s"}`}
        />
        <KpiCard
          label="Student attendance"
          value={attendance.students === null ? "—" : `${attendance.students}%`}
          icon={CalendarCheck}
          tone="green"
          hint={attendance.students === null ? "No attendance marked yet" : "Present or late, whole year"}
        />
      </KpiGrid>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel
          title="Fee collection by month"
          description={
            best
              ? `Best month ${best.label} · ${inrShort(best.amount)} · dashed line = monthly average`
              : "Payments received each month of the school year"
          }
          icon={TrendingUp}
          className="xl:col-span-2"
        >
          {monthsWithMoney.length === 0 ? (
            <EmptyState icon={IndianRupee} title="No payments this year yet" />
          ) : (
            <>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyFees} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke="var(--line-subtle)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--fg-subtle)", fontSize: 11 }} interval={0} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      width={52}
                      tick={{ fill: "var(--fg-subtle)", fontSize: 11 }}
                      tickFormatter={(v) => inrShort(Number(v))}
                    />
                    <Tooltip cursor={{ fill: "var(--elev-2)" }} content={<ChartTooltip format={inrFull} />} />
                    <ReferenceLine y={monthlyAverage} stroke="var(--fg-subtle)" strokeDasharray="4 4" ifOverflow="extendDomain" />
                    <Bar dataKey="amount" name="Collected" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <details className="mt-3 text-xs">
                <summary className="cursor-pointer text-fg-subtle hover:text-fg">Show the numbers</summary>
                <dl className="mt-2 grid grid-cols-3 gap-x-4 gap-y-1 sm:grid-cols-4 lg:grid-cols-6">
                  {monthlyFees.map((m) => (
                    <div key={m.key} className="flex justify-between gap-2 border-b border-line-subtle py-1">
                      <dt className="text-fg-subtle">{m.label}</dt>
                      <dd className="font-medium text-fg tabular-nums">{inrShort(m.amount)}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </>
          )}
        </Panel>

        <Panel title="Attendance" description="Share of marked days present or late" icon={CalendarCheck}>
          <div className="flex h-full flex-wrap items-center justify-around gap-6 py-2">
            <RingMeter value={attendance.students} label="Students" hint={attendance.students === null ? "Not marked yet" : undefined} />
            <RingMeter value={attendance.teachers} label="Teachers" colour="var(--accent)" hint={attendance.teachers === null ? "Not marked yet" : undefined} />
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Subject performance" description="Average score per subject · dashed line = school average" icon={BookOpen}>
          <RankedBars
            rows={subjects.map((s) => ({ key: s.subject, label: s.subject, value: s.percentage, display: `${s.percentage}%` }))}
            max={100}
            reference={examAvg !== null ? { value: examAvg, label: `School average ${examAvg}%` } : undefined}
            isMuted={(r) => examAvg !== null && r.value < examAvg}
            emptyText="No marks entered this year yet"
          />
        </Panel>

        <Panel title="Teacher leaderboard" description="Ranked by their students' average exam score" icon={Award} bodyClassName="p-0">
          {teachers.length === 0 ? (
            <EmptyState icon={Award} title="No marks entered this year yet" />
          ) : (
            <ol className="max-h-[360px] divide-y divide-line-subtle overflow-y-auto">
              {teachers.map((t, i) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                      i < 3 ? "bg-accent text-on-accent" : "bg-elev-2 text-fg-subtle"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-fg">{t.name}</p>
                    <p className="truncate text-xs text-fg-subtle">{t.subject}</p>
                  </div>
                  <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-elev-3 sm:block" aria-hidden>
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, t.studentAverage)}%` }} />
                  </span>
                  <span className="w-11 text-right text-sm font-semibold text-fg tabular-nums">{t.studentAverage}%</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
