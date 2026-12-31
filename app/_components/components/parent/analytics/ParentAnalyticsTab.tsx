"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  IndianRupee,
  LineChart,
  Trophy,
} from "lucide-react";
import {
  fetchParentEventsList,
  fetchParentHomeworkList,
  loadParentAnalytics,
  peekParentAnalytics,
  type ParentAnalyticsPayload,
} from "@/lib/parent/loadParentPortal";
import ParentTimellyLoader from "../ParentTimellyLoader";
import { Alert, Badge, EmptyState, InitialsAvatar, btnClass } from "../../common/ui";
import { CalendarLeaf, Stat, StatSheet, Sheet, DiaryPage, DiaryHeader } from "../kit/diary";
import { RingMeter } from "../../common/charts/RingMeter";
import { SplitBar } from "../../common/charts/SplitBar";
import { formatAmount } from "../../../utils/format";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

interface HomeworkApiItem {
  id: string;
  subject: string;
  title: string;
  dueDate: string | null;
  hasSubmitted?: boolean;
}

interface EventApiItem {
  id: string;
  title: string;
  eventDate?: string | null;
  teacher?: { name?: string | null } | null;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export default function ParentAnalyticsTab() {
  const { data: session } = useSession();
  const { t, locale } = useParentT();
  const studentId = session?.user?.studentId ?? null;
  const [data, setData] = useState<ParentAnalyticsPayload | null>(() => peekParentAnalytics(null));
  const [loading, setLoading] = useState(!peekParentAnalytics(null));
  const [error, setError] = useState(false);
  const [homework, setHomework] = useState<HomeworkApiItem[]>([]);
  const [events, setEvents] = useState<EventApiItem[]>([]);

  useEffect(() => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    const peeked = peekParentAnalytics(studentId);
    if (peeked) {
      setData(peeked);
      setLoading(false);
    }
    let active = true;
    (async () => {
      try {
        const payload = await loadParentAnalytics(studentId, {
          onLoaded: (p) => {
            if (active) {
              setData(p);
              setLoading(false);
            }
          },
        });
        if (!active) return;
        setData(payload);
        setError(false);
      } catch (e) {
        console.error("Failed to load analytics:", e);
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [studentId]);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    Promise.all([fetchParentHomeworkList(studentId), fetchParentEventsList(studentId)])
      .then(([hw, ev]) => {
        if (!active) return;
        setHomework(Array.isArray(hw?.homeworks) ? (hw.homeworks as HomeworkApiItem[]) : []);
        setEvents(Array.isArray(ev?.events) ? (ev.events as EventApiItem[]) : []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [studentId]);

  const dueHomework = useMemo(() => {
    const ts = (d: string | null) => (d ? new Date(d).getTime() || Infinity : Infinity);
    return homework
      .filter((h) => !h.hasSubmitted)
      .sort((a, b) => ts(a.dueDate) - ts(b.dueDate))
      .slice(0, 4);
  }, [homework]);

  const upcomingEvents = useMemo(() => {
    const today = startOfDay(new Date());
    return events
      .filter((e) => e.eventDate && startOfDay(new Date(e.eventDate)) >= today)
      .sort((a, b) => new Date(a.eventDate!).getTime() - new Date(b.eventDate!).getTime())
      .slice(0, 3);
  }, [events]);

  const header = <DiaryHeader eyebrow={t("common.yourChild")} title={t("nav.analytics")} description={t("an.desc")} />;

  if (loading) {
    return (
      <DiaryPage>
        {header}
        <ParentTimellyLoader preset="analytics" className="w-full" />
      </DiaryPage>
    );
  }

  if (error || !data) {
    return (
      <DiaryPage>
        {header}
        <Alert tone="error">
          <p>{t("common.loadFailed")}</p>
          <button type="button" onClick={() => window.location.reload()} className={`${btnClass("secondary", "sm")} mt-3`}>
            {t("common.tryAgain")}
          </button>
        </Alert>
      </DiaryPage>
    );
  }

  const att = data.stats.attendance;
  const hw = data.stats.homework;
  const grade = data.stats.grade;
  const fee = data.stats.fee;
  const hasAttendance = att.total > 0;
  const hasMarks = data.performance.data.length > 0;
  const onTime = Math.max(0, data.attendanceAnalysis.present - data.attendanceAnalysis.late);

  const dueLabel = (d: string | null) => {
    if (!d) return t("hw.noDue");
    const days = Math.round((startOfDay(new Date(d)) - startOfDay(new Date())) / 86400000);
    if (Number.isNaN(days)) return t("hw.noDue");
    if (days < 0) return t("hw.kpi.overdue");
    if (days === 0) return t("hw.dueToday");
    if (days === 1) return t("hw.dueTomorrow");
    return t("hw.dueIn", { n: days });
  };

  const monthLabel = (p: { m: string; key?: string }) =>
    p.key ? new Date(`${p.key}-01T00:00:00`).toLocaleDateString(locale, { month: "short" }) : p.m;

  return (
    <DiaryPage>
      {header}

      {/* Who + overall result */}
      <section className="flex items-center gap-4 rounded-2xl border border-line bg-elev-1 p-5 sm:gap-6 sm:p-6">
        <InitialsAvatar name={data.student.name || t("common.student")} src={data.student.photoUrl} size="xl" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[26px] font-medium leading-tight tracking-tight text-fg sm:text-[32px]">{data.student.name}</h2>
          <p className="mt-0.5 text-sm text-fg-subtle">
            {data.student.class}
            {data.student.rollNo ? ` · ${t("profile.roll", { r: data.student.rollNo })}` : ""}
          </p>
          {hasMarks && (
            <p className="mt-2 text-sm text-fg-muted">
              {t("mk.kpi.grade")} <span className="font-semibold text-fg">{grade.letter}</span> · {grade.score.toFixed(1)}%
            </p>
          )}
        </div>
      </section>

      <StatSheet phoneCols={2}>
        <Stat
          label={t("nav.attendance")}
          value={hasAttendance ? `${att.percent}%` : "—"}
          icon={CalendarCheck}
          tone={!hasAttendance ? "navy" : att.percent >= 75 ? "green" : "red"}
          hint={hasAttendance ? t("home.kpi.daysPresent", { present: att.present, total: att.total }) : t("home.kpi.noAttendance")}
        />
        <Stat
          label={t("nav.homework")}
          value={hw.total > 0 ? `${hw.completion}%` : "—"}
          icon={BookOpen}
          tone="sky"
          hint={hw.total > 0 ? t("hw.kpi.submittedHint", { n: hw.submitted, total: hw.total }) : t("home.kpi.noHomework")}
        />
        <Stat
          label={t("home.kpi.marks")}
          value={hasMarks ? `${grade.score.toFixed(0)}%` : "—"}
          icon={Trophy}
          tone="gold"
          hint={hasMarks ? `${t("mk.kpi.grade")} ${grade.letter}` : t("home.kpi.noMarks")}
        />
        <Stat
          label={t("home.kpi.fees")}
          value={fee.pending > 0 ? formatAmount(fee.pending, fee.pending >= 100000) : "₹0"}
          icon={IndianRupee}
          tone={fee.pending > 0 ? "red" : "green"}
          hint={fee.pending > 0 ? t("home.kpi.outstanding") : t("home.kpi.nothingOutstanding")}
        />
      </StatSheet>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:gap-8">
        {/* Marks trend */}
        <Sheet
          title={t("an.trend")}
          description={t("an.trendDesc")}
          icon={LineChart}
          className="lg:col-span-3"
          actions={hasMarks ? <Badge tone="navy">{t("profile.perf.average", { pct: data.performance.average })}</Badge> : null}
        >
          {hasMarks ? (
            <div className="flex h-48 items-end gap-2 sm:gap-4" role="img" aria-label={t("an.trend")}>
              {data.performance.data.map((p) => (
                <div key={p.key ?? p.m} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${monthLabel(p)}: ${p.v}%`}>
                  <span className="text-xs font-semibold tabular-nums text-fg">{p.v}%</span>
                  <div
                    className="w-full max-w-[44px] rounded-t-lg bg-primary transition-[height] duration-700"
                    style={{ height: `${Math.max(4, p.v)}%` }}
                  />
                  <span className="text-[11px] text-fg-subtle">{monthLabel(p)}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={LineChart} title={t("home.kpi.noMarks")} />
          )}
        </Sheet>

        {/* Attendance split */}
        <Sheet title={t("nav.attendance")} description={t("common.thisYear")} icon={CalendarCheck} className="lg:col-span-2">
          {hasAttendance ? (
            <div className="space-y-5">
              <RingMeter
                value={data.attendanceAnalysis.percent}
                label={t("att.month.present")}
                colour={data.attendanceAnalysis.percent >= 75 ? "rgb(16 185 129)" : "rgb(239 68 68)"}
              />
              <SplitBar
                segments={[
                  { key: "p", label: t("att.status.PRESENT"), value: onTime, colour: "rgb(16 185 129)" },
                  { key: "l", label: t("att.status.LATE"), value: data.attendanceAnalysis.late, colour: "rgb(249 115 22)" },
                  { key: "a", label: t("att.status.ABSENT"), value: data.attendanceAnalysis.absent, colour: "rgb(239 68 68)" },
                ]}
                format={(n) => t(n === 1 ? "common.dayCount" : "common.daysCount", { n })}
              />
            </div>
          ) : (
            <EmptyState icon={CalendarCheck} title={t("att.kpi.noData")} />
          )}
        </Sheet>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
        <Sheet
          title={t("an.dueHomework")}
          icon={ClipboardCheck}
          bodyClassName=""
          actions={
            <Link href="/parent?tab=homework" className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline">
              {t("an.seeAll")} <ChevronRight size={14} />
            </Link>
          }
        >
          {dueHomework.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title={t("home.kpi.allDone")} />
          ) : (
            <ul className="divide-y divide-line-subtle">
              {dueHomework.map((h) => {
                const label = dueLabel(h.dueDate);
                const overdue = label === t("hw.kpi.overdue");
                return (
                  <li key={h.id} className="flex items-center gap-3 px-4 py-3 sm:px-6">
                    <CalendarLeaf date={h.dueDate ? new Date(h.dueDate) : null} locale={locale} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-fg">{h.title}</p>
                      <p className="truncate text-xs text-fg-subtle">{h.subject}</p>
                    </div>
                    <Badge tone={overdue ? "red" : "gold"}>{label}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Sheet>

        <Sheet
          title={t("home.events.title")}
          icon={CalendarDays}
          bodyClassName=""
          actions={
            <Link href="/parent?tab=workshops" className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline">
              {t("an.seeAll")} <ChevronRight size={14} />
            </Link>
          }
        >
          {upcomingEvents.length === 0 ? (
            <EmptyState icon={CalendarDays} title={t("home.events.empty")} />
          ) : (
            <ul className="divide-y divide-line-subtle">
              {upcomingEvents.map((e) => {
                const d = new Date(e.eventDate!);
                return (
                  <li key={e.id} className="flex items-center gap-3 px-4 py-3 sm:px-6">
                    <CalendarLeaf date={d} locale={locale} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-fg">{e.title}</p>
                      <p className="truncate text-xs text-fg-subtle">
                        {d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })}
                        {e.teacher?.name ? ` · ${e.teacher.name}` : ""}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Sheet>
      </div>
    </DiaryPage>
  );
}
