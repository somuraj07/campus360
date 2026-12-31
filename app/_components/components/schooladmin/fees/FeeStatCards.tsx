"use client";

import type { ReactNode } from "react";
import { CalendarClock, TrendingUp, Users } from "lucide-react";
import type { FeeSummary } from "./types";
import { formatRupee } from "@/lib/formatRupee";
import { Panel } from "../../common/ui";

interface FeeStatCardsProps {
  stats: FeeSummary | null;
}

const rupee = (n: number) => `₹${formatRupee(n)}`;

function pctOf(part: number, whole: number) {
  return whole > 0 ? Math.max(0, Math.min(100, Math.round((part / whole) * 100))) : 0;
}

/** Fees overview: current-year collection, student status and previous-year carry-over. */
export default function FeeStatCards({ stats }: FeeStatCardsProps) {
  const totalFee = stats?.totalFee ?? 0;
  const totalDiscount = stats?.totalDiscount ?? 0;
  const collected = stats?.totalCollected ?? 0;
  const due = stats?.totalDue ?? 0;
  const unplaced = stats?.unplacedPayments ?? 0;
  const unplacedStudents = stats?.unplacedStudents ?? 0;

  const totalStudents = stats?.totalStudents ?? 0;
  const paidStudents = stats?.paid ?? 0;
  const pendingStudents = stats?.pending ?? 0;

  const prevTotal = stats?.previousYearTotalFee ?? 0;
  const prevCollected = stats?.previousYearCollected ?? 0;
  const prevDue = stats?.previousYearDue ?? 0;

  // Rate is collected against (collected + still owed), so it never exceeds 100%.
  const collectionPct = pctOf(collected, collected + due);
  const studentBase = paidStudents + pendingStudents;
  const paidStudentPct = pctOf(paidStudents, studentBase);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {/* Current-year collection */}
      <Panel
        title="Current year collection"
        description="Excludes previous-year pending"
        icon={TrendingUp}
        className="lg:col-span-2"
      >
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <p className="text-[13px] font-medium text-fg-subtle">Collected</p>
            <p className="mt-1 text-[34px] font-semibold leading-none tracking-tight text-fg tabular-nums">
              {rupee(collected)}
            </p>
          </div>
          <p className="text-sm text-fg-subtle">
            <span className="text-2xl font-semibold text-fg tabular-nums">{collectionPct}%</span> collected
          </p>
        </div>

        <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-elev-3" aria-hidden>
          <span className="h-full bg-primary transition-all" style={{ width: `${collectionPct}%` }} />
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-4 sm:grid-cols-4">
          <Figure label="Billed (before discount)" value={rupee(totalFee)} />
          <Figure label="Discount given" value={rupee(totalDiscount)} />
          <Figure label="Collected" value={rupee(collected)} dot="bg-primary" />
          <Figure
            label="Outstanding"
            value={rupee(due)}
            dot="bg-elev-3 ring-1 ring-line-strong"
            valueClass={due > 0 ? "text-red-700 dark:text-red-400" : undefined}
          />
        </dl>

        {unplaced > 0 ? (
          <p className="mt-4 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            + {rupee(unplaced)} was paid on fee heads that {unplacedStudents} student
            {unplacedStudents === 1 ? " no longer owes" : "s no longer owe"}. It isn&apos;t counted in Collected.
          </p>
        ) : null}
      </Panel>

      <div className="flex flex-col gap-5">
        {/* Students */}
        <Panel title="Students" description={`${totalStudents.toLocaleString("en-IN")} enrolled`} icon={Users}>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-elev-3" aria-hidden>
            <span className="h-full bg-emerald-500" style={{ width: `${paidStudentPct}%` }} />
            <span className="h-full bg-amber-500" style={{ width: `${studentBase > 0 ? 100 - paidStudentPct : 0}%` }} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-4">
            <Figure label="Fully paid" value={paidStudents.toLocaleString("en-IN")} dot="bg-emerald-500" />
            <Figure label="With dues" value={pendingStudents.toLocaleString("en-IN")} dot="bg-amber-500" />
          </dl>
        </Panel>

        {/* Previous year */}
        <Panel title="Previous year" description="Tracked separately from current fees" icon={CalendarClock}>
          <dl className="grid grid-cols-2 gap-4">
            <Figure
              label="Still pending"
              value={rupee(prevDue)}
              valueClass={prevDue > 0 ? "text-amber-700 dark:text-amber-400" : undefined}
            />
            <Figure label="Recovered" value={rupee(prevCollected)} />
          </dl>
          {prevTotal > 0 ? (
            <p className="mt-3 text-xs text-fg-subtle">
              {pctOf(prevCollected, prevTotal)}% of {rupee(prevTotal)} carried over
            </p>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}

function Figure({
  label,
  value,
  dot,
  valueClass = "text-fg",
}: {
  label: string;
  value: ReactNode;
  dot?: string;
  valueClass?: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs text-fg-subtle">
        {dot ? <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden /> : null}
        {label}
      </dt>
      <dd className={`mt-1 truncate text-lg font-semibold tabular-nums ${valueClass}`}>{value}</dd>
    </div>
  );
}
