"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarClock, CheckCircle2, ChevronDown, ClipboardList, Hourglass, ListChecks } from "lucide-react";
import { Badge, EmptyState } from "../../common/ui";
import { CalendarLeaf, Stat, StatSheet, Sheet, DiaryPage, DiaryHeader } from "../kit/diary";
import ParentTimellyLoader from "../ParentTimellyLoader";
import { fetchExamTerms } from "@/lib/api/examTerms";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

interface SyllabusUnit {
  id: string;
  unitName: string;
  completedPercent: number;
  order: number;
}

interface SyllabusTracking {
  id: string;
  subject: string;
  completedPercent: number;
  units: SyllabusUnit[];
}

interface ExamSchedule {
  id: string;
  subject: string;
  examDate: string;
  startTime: string;
  durationMin: number;
}

interface TermData {
  id: string;
  name: string;
  status: "COMPLETED" | "UPCOMING" | "ONGOING";
  class: { teacher: { name: string | null } | null; name: string; section: string };
  schedules: ExamSchedule[];
  syllabus: SyllabusTracking[];
}

const STATUS_TONE = { UPCOMING: "sky", ONGOING: "green", COMPLETED: "navy" } as const;

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function subjectProgress(s: SyllabusTracking) {
  // Some schools only track per-unit progress and leave the subject total at 0.
  return s.units.length > 0
    ? Math.round(s.units.reduce((acc, u) => acc + u.completedPercent, 0) / s.units.length)
    : s.completedPercent;
}

function formatDuration(min: number) {
  if (!min) return "";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`;
}

export default function ParentExamsTab() {
  const { t, locale } = useParentT();
  const statusLabel = (st: TermData["status"]) => t(`ex.status.${st}`);
  const [rawData, setRawData] = useState<TermData[]>([]);
  const [selectedTermName, setSelectedTermName] = useState("");
  const [openSubject, setOpenSubject] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data: result } = await fetchExamTerms();
        const data: TermData[] = Array.isArray(result) ? result : (result as { terms?: TermData[] })?.terms || [];
        setRawData(data);
        if (data.length > 0) {
          const preferred = data.find((t) => t.status === "ONGOING") ?? data.find((t) => t.status === "UPCOMING");
          setSelectedTermName((preferred ?? data[0]).name);
        }
      } catch (e) {
        console.error("Fetch failed", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const uniqueTerms = useMemo(() => {
    const map = new Map<string, { name: string; status: TermData["status"] }>();
    rawData.forEach((t) => !map.has(t.name) && map.set(t.name, { name: t.name, status: t.status }));
    return Array.from(map.values());
  }, [rawData]);

  const activeTermData = useMemo(() => rawData.filter((t) => t.name === selectedTermName), [rawData, selectedTermName]);
  const termStatus: TermData["status"] =
    activeTermData.length === 0
      ? "UPCOMING"
      : activeTermData.every((t) => t.status === "COMPLETED")
        ? "COMPLETED"
        : activeTermData.some((t) => t.status === "ONGOING")
          ? "ONGOING"
          : "UPCOMING";

  const schedules = useMemo(
    () =>
      activeTermData
        .flatMap((t) => t.schedules)
        .sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime()),
    [activeTermData]
  );

  const syllabus = useMemo(() => {
    const bySubject = new Map<string, SyllabusTracking>();
    activeTermData.flatMap((t) => t.syllabus).forEach((s) => !bySubject.has(s.subject) && bySubject.set(s.subject, s));
    return Array.from(bySubject.values());
  }, [activeTermData]);

  const today = startOfDay(new Date());
  const nextExam = schedules.find((s) => startOfDay(new Date(s.examDate)) >= today) ?? null;
  const daysLeft = nextExam ? Math.round((startOfDay(new Date(nextExam.examDate)) - today) / 86400000) : null;
  const avgSyllabus = syllabus.length
    ? Math.round(syllabus.reduce((a, s) => a + subjectProgress(s), 0) / syllabus.length)
    : null;

  if (loading) {
    return (
      <DiaryPage>
        <DiaryHeader eyebrow={t("common.yourChild")} title={t("nav.exams")} />
        <ParentTimellyLoader preset="exams" className="w-full" />
      </DiaryPage>
    );
  }

  if (uniqueTerms.length === 0) {
    return (
      <DiaryPage>
        <DiaryHeader eyebrow={t("common.yourChild")} title={t("nav.exams")} description={t("ex.desc")} />
        <Sheet>
          <EmptyState
            icon={ClipboardList}
            title={t("ex.emptyTitle")}
            description={t("ex.emptyDesc")}
          />
        </Sheet>
      </DiaryPage>
    );
  }

  return (
    <DiaryPage>
      <DiaryHeader
        eyebrow={t("common.yourChild")}
        title={t("nav.exams")}
        description={t("ex.desc")}
      />

      {/* Term picker — sideways scroll on phones */}
      {uniqueTerms.length > 1 && (
        <div className="-mx-3 overflow-x-auto px-3 no-scrollbar sm:mx-0 sm:px-0">
          <div className="flex gap-2">
            {uniqueTerms.map((term) => {
              const active = term.name === selectedTermName;
              return (
                <button
                  key={term.name}
                  type="button"
                  onClick={() => {
                    setSelectedTermName(term.name);
                    setOpenSubject(null);
                  }}
                  aria-pressed={active}
                  className={`shrink-0 rounded-xl border px-4 py-2.5 text-left transition ${
                    active ? "border-primary bg-primary/10 ring-1 ring-primary/30" : "border-line bg-elev-1 hover:bg-elev-2"
                  }`}
                >
                  <p className="text-[13px] font-semibold capitalize text-fg">{term.name}</p>
                  <p className="text-[11px] text-fg-subtle">{statusLabel(term.status)}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <StatSheet phoneCols={2}>
        <Stat
          label={t("ex.kpi.next")}
          value={nextExam ? new Date(nextExam.examDate).toLocaleDateString(locale, { day: "numeric", month: "short" }) : "—"}
          icon={CalendarClock}
          tone="sky"
          hint={nextExam ? <span className="capitalize">{nextExam.subject}</span> : termStatus === "COMPLETED" ? t("ex.kpi.termFinished") : t("ex.kpi.noneScheduled")}
        />
        <Stat
          label={t("ex.kpi.daysLeft")}
          value={daysLeft === null ? "—" : daysLeft === 0 ? t("common.today") : daysLeft}
          icon={Hourglass}
          tone="gold"
          hint={daysLeft === null ? t("ex.kpi.noUpcoming") : t("ex.kpi.untilNext")}
        />
        <Stat label={t("ex.kpi.count")} value={schedules.length} icon={ListChecks} tone="navy" hint={<span className="capitalize">{selectedTermName}</span>} />
        <Stat
          label={t("ex.kpi.syllabus")}
          value={avgSyllabus === null ? "—" : `${avgSyllabus}%`}
          icon={BookOpen}
          tone="green"
          hint={syllabus.length ? t("ex.kpi.avgOf", { n: syllabus.length }) : t("ex.kpi.notTracked")}
        />
      </StatSheet>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 lg:gap-8">
        <Sheet
          title={t("ex.timetable")}
          icon={CalendarClock}
          actions={<Badge tone={STATUS_TONE[termStatus]} dot>{statusLabel(termStatus)}</Badge>}
          bodyClassName=""
          className="lg:col-span-2"
        >
          {schedules.length === 0 ? (
            <EmptyState icon={CalendarClock} title={t("ex.datesTbd")} description={t("ex.datesTbdDesc")} />
          ) : (
            <ul className="divide-y divide-line-subtle">
              {schedules.map((exam) => {
                const d = new Date(exam.examDate);
                const past = startOfDay(d) < today;
                const isNext = nextExam?.id === exam.id;
                return (
                  <li key={exam.id} className={`flex items-center gap-3 px-4 py-3 sm:px-6 ${past ? "opacity-60" : ""}`}>
                    <CalendarLeaf date={d} locale={locale} muted={!isNext} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold capitalize text-fg">{exam.subject}</p>
                      <p className="text-xs text-fg-subtle">
                        {d.toLocaleDateString(locale, { weekday: "short" })} · {exam.startTime}
                        {exam.durationMin ? ` · ${formatDuration(exam.durationMin)}` : ""}
                      </p>
                    </div>
                    {isNext && <Badge tone="sky">{t("ex.nextBadge")}</Badge>}
                    {past && <CheckCircle2 size={16} className="shrink-0 text-fg-faint" aria-label={t("ex.done")} />}
                  </li>
                );
              })}
            </ul>
          )}
        </Sheet>

        <Sheet
          title={t("ex.syllabus")}
          description={t("ex.syllabusHint")}
          icon={BookOpen}
          bodyClassName=""
          className="lg:col-span-3"
        >
          {syllabus.length === 0 ? (
            <EmptyState icon={BookOpen} title={t("ex.syllabusEmpty")} description={t("ex.syllabusEmptyDesc")} />
          ) : (
            <ul className="divide-y divide-line-subtle">
              {syllabus.map((s) => {
                const pct = subjectProgress(s);
                const open = openSubject === s.subject;
                const units = [...s.units].sort((a, b) => a.order - b.order);
                const done = units.filter((u) => u.completedPercent >= 100).length;
                return (
                  <li key={s.subject}>
                    <button
                      type="button"
                      onClick={() => setOpenSubject(open ? null : s.subject)}
                      aria-expanded={open}
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-elev-2 sm:px-5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="truncate text-sm font-semibold capitalize text-fg">{s.subject}</p>
                          <p className="text-sm font-semibold tabular-nums text-fg">{pct}%</p>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-elev-3">
                          <div
                            className={`h-full rounded-full transition-[width] duration-700 ${pct >= 100 ? "bg-emerald-500" : "bg-primary"}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                        {units.length > 0 && (
                          <p className="mt-1.5 text-[11px] text-fg-subtle">
                            {t("ex.unitsDone", { done, total: units.length })}
                          </p>
                        )}
                      </div>
                      {units.length > 0 && (
                        <ChevronDown size={16} className={`shrink-0 text-fg-faint transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
                      )}
                    </button>
                    {open && units.length > 0 && (
                      <ul className="space-y-1.5 px-4 pb-4 sm:px-5">
                        {units.map((u) => {
                          const complete = u.completedPercent >= 100;
                          return (
                            <li key={u.id} className="flex items-center gap-3 rounded-lg bg-well px-3 py-2">
                              {complete ? (
                                <CheckCircle2 size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <span className="h-[15px] w-[15px] shrink-0 rounded-full border-2 border-line-strong" aria-hidden />
                              )}
                              <span className={`min-w-0 flex-1 truncate text-[13px] ${complete ? "text-fg-muted" : "text-fg"}`}>{u.unitName}</span>
                              <span className="text-xs font-medium tabular-nums text-fg-subtle">{complete ? t("ex.done") : `${u.completedPercent}%`}</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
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
