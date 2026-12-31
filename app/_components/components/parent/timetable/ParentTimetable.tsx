"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { BookOpen, CalendarDays, Coffee, MapPin, UserRound } from "lucide-react";
import ParentTimellyLoader from "../ParentTimellyLoader";
import type { TimetableEntry, TimetablePayload } from "../../timetable/TimetableGrid";
import { fetchMyTimetable } from "@/lib/api/timetable";
import { Alert, Badge, EmptyState, Segmented } from "../../common/ui";
import { Sheet, DiaryPage, DiaryHeader } from "../kit/diary";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";
import { weekdayName } from "@/app/_components/i18n/parent/format";

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const timetableCache = new Map<string, TimetablePayload>();

function classLabel(timetable: TimetablePayload) {
  const c = timetable?.class;
  if (!c) return "";
  return `${c.name ?? "Class"}${c.section ? ` - ${c.section}` : ""}`;
}

function toMinutes(t: string) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

function useNowMinutes() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return { day: now.getDay(), minutes: now.getHours() * 60 + now.getMinutes() };
}

export default function ParentTimetableTab() {
  const { data: session } = useSession();
  const { t, locale } = useParentT();
  const dayName = (d: number, style: "long" | "short" = "long") => weekdayName(d, locale, style);
  const studentId = session?.user?.studentId ?? "current";
  const cached = timetableCache.get(studentId);
  const [timetable, setTimetable] = useState<TimetablePayload>(cached ?? null);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"day" | "week">("day");
  const now = useNowMinutes();
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDay());

  const loadTimetable = useCallback(async () => {
    if (timetableCache.has(studentId)) {
      setTimetable(timetableCache.get(studentId) ?? null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { ok, data } = await fetchMyTimetable();
      if (!ok) throw new Error(data.message || "Failed to load timetable");
      const next = (data.timetable ?? null) as TimetablePayload;
      timetableCache.set(studentId, next);
      setTimetable(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load timetable");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    void loadTimetable();
  }, [loadTimetable]);

  const entriesByDay = useMemo(() => {
    const grouped = new Map<number, TimetableEntry[]>();
    for (const day of DAY_ORDER) grouped.set(day, []);
    for (const entry of timetable?.entries ?? []) {
      grouped.set(entry.dayOfWeek, [...(grouped.get(entry.dayOfWeek) ?? []), entry]);
    }
    for (const [day, entries] of grouped) {
      grouped.set(day, entries.sort((a, b) => a.slotOrder - b.slotOrder || a.startTime.localeCompare(b.startTime)));
    }
    return grouped;
  }, [timetable]);

  const activeDays = useMemo(() => DAY_ORDER.filter((d) => (entriesByDay.get(d)?.length ?? 0) > 0), [entriesByDay]);

  // If today has no classes (e.g. Sunday), open on the first school day instead.
  useEffect(() => {
    if (activeDays.length && !activeDays.includes(selectedDay)) {
      const nextDay = DAY_ORDER.slice(DAY_ORDER.indexOf(now.day) + 1).concat(DAY_ORDER).find((d) => activeDays.includes(d));
      setSelectedDay(nextDay ?? activeDays[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-pick when the set of school days changes
  }, [activeDays]);

  const header = (
    <DiaryHeader
      eyebrow={t("common.yourChild")}
      title={t("nav.timetable")}
      description={timetable?.class ? t("tt.desc", { cls: classLabel(timetable) }) : t("tt.descGeneric")}
      actions={
        activeDays.length ? (
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "day", label: t("tt.day") },
              { value: "week", label: t("tt.week") },
            ]}
          />
        ) : null
      }
    />
  );

  if (loading) {
    return (
      <DiaryPage>
        {header}
        <ParentTimellyLoader preset="shell" className="w-full" />
      </DiaryPage>
    );
  }

  if (!timetable || (timetable.entries ?? []).length === 0) {
    return (
      <DiaryPage>
        {header}
        {error ? <Alert tone="error">{t("common.loadFailed")}</Alert> : null}
        <Sheet>
          <EmptyState
            icon={CalendarDays}
            title={t("tt.emptyTitle")}
            description={t("tt.emptyDesc")}
          />
        </Sheet>
      </DiaryPage>
    );
  }

  const dayEntries = entriesByDay.get(selectedDay) ?? [];
  const isToday = selectedDay === now.day;
  const periodCount = dayEntries.filter((e) => e.slotType !== "BREAK").length;

  return (
    <DiaryPage>
      {header}
      {error ? <Alert tone="error">{t("common.loadFailed")}</Alert> : null}

      {view === "day" ? (
        <>
          {/* Day strip — scrolls sideways on phones */}
          <div className="-mx-3 overflow-x-auto px-3 no-scrollbar sm:mx-0 sm:px-0">
            <div className="flex gap-2">
              {activeDays.map((d) => {
                const active = d === selectedDay;
                const count = (entriesByDay.get(d) ?? []).filter((e) => e.slotType !== "BREAK").length;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDay(d)}
                    aria-pressed={active}
                    className={`flex min-w-[4.5rem] shrink-0 flex-col items-center rounded-xl border px-3 py-2.5 transition sm:min-w-[6rem] ${
                      active
                        ? "border-primary bg-primary text-on-primary shadow-sm"
                        : "border-line bg-elev-1 text-fg hover:bg-elev-2"
                    }`}
                  >
                    <span className="font-display text-[17px] font-medium leading-tight">{dayName(d, "short")}</span>
                    <span className={`text-[11px] ${active ? "text-on-primary/80" : "text-fg-subtle"}`}>
                      {d === now.day ? t("common.today") : t("tt.periods", { n: count })}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Sheet
            title={dayName(selectedDay)}
            description={`${t("tt.periods", { n: periodCount })}${
              dayEntries.length ? ` · ${dayEntries[0].startTime} – ${dayEntries[dayEntries.length - 1].endTime}` : ""
            }`}
            icon={CalendarDays}
            actions={isToday ? <Badge tone="green" dot>{t("common.today")}</Badge> : null}
            bodyClassName=""
          >
            <ol className="relative px-4 py-4 sm:px-5">
              {dayEntries.map((entry, i) => {
                const isBreak = entry.slotType === "BREAK";
                const start = toMinutes(entry.startTime);
                const end = toMinutes(entry.endTime);
                const live = isToday && now.minutes >= start && now.minutes < end;
                const past = isToday && now.minutes >= end;
                return (
                  <li key={`${entry.dayOfWeek}-${entry.slotOrder}-${entry.startTime}`} className="relative flex gap-3 pb-3 last:pb-0 sm:gap-4">
                    {/* time rail */}
                    <div className="w-12 shrink-0 pt-3 text-right sm:w-14">
                      <p className={`font-mono text-[13px] font-medium tabular-nums ${past ? "text-fg-faint" : "text-fg"}`}>{entry.startTime}</p>
                      <p className="font-mono text-[11px] tabular-nums text-fg-faint">{entry.endTime}</p>
                    </div>
                    <div className="relative flex flex-col items-center">
                      <span
                        className={`mt-4 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-elev-1 ${
                          live ? "bg-emerald-500" : isBreak ? "bg-amber-400" : past ? "bg-fg-faint" : "bg-primary"
                        }`}
                      />
                      {i < dayEntries.length - 1 && <span className="w-px flex-1 bg-line" aria-hidden />}
                    </div>
                    <div
                      className={`min-w-0 flex-1 rounded-xl border px-3.5 py-3 ${
                        live
                          ? "border-emerald-500/40 bg-emerald-500/5"
                          : isBreak
                            ? "border-dashed border-amber-400/40 bg-amber-400/5"
                            : "border-line bg-surface"
                      } ${past ? "opacity-60" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="flex min-w-0 items-center gap-2 text-[15px] font-semibold text-fg">
                          {isBreak ? (
                            <Coffee size={15} className="shrink-0 text-amber-600 dark:text-amber-300" />
                          ) : (
                            <BookOpen size={15} className="shrink-0 text-primary" />
                          )}
                          <span className="truncate">{isBreak ? t("tt.break") : entry.subject || entry.title}</span>
                        </p>
                        {live && <Badge tone="green" dot>{t("tt.now")}</Badge>}
                      </div>
                      {!isBreak && (
                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-subtle">
                          <span className="inline-flex items-center gap-1">
                            <UserRound size={12} aria-hidden />
                            {entry.teacher?.name || t("tt.noTeacher")}
                          </span>
                          {entry.room && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={12} aria-hidden />
                              {entry.room}
                            </span>
                          )}
                        </div>
                      )}
                      {isBreak && entry.title && entry.title.toLowerCase() !== "break" && (
                        <p className="mt-0.5 text-xs text-fg-subtle">{entry.title}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Sheet>
        </>
      ) : (
        <WeekGrid activeDays={activeDays} entriesByDay={entriesByDay} today={now.day} dayName={dayName} />
      )}
    </DiaryPage>
  );
}

/** Slots × days table. Rows are slot positions (slotOrder), so breaks line up across days. */
function WeekGrid({
  activeDays,
  entriesByDay,
  today,
  dayName,
}: {
  activeDays: number[];
  entriesByDay: Map<number, TimetableEntry[]>;
  today: number;
  dayName: (d: number, style?: "long" | "short") => string;
}) {
  const { t } = useParentT();
  const slots = Array.from(
    new Set(activeDays.flatMap((d) => (entriesByDay.get(d) ?? []).map((e) => e.slotOrder)))
  ).sort((a, b) => a - b);

  return (
    <Sheet title={t("tt.weekTitle")} description={t("tt.weekDesc")} icon={CalendarDays} bodyClassName="">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-left text-sm">
          <thead>
            <tr className="bg-well text-xs font-medium text-fg-subtle">
              <th className="sticky left-0 z-10 w-16 border-b border-line bg-well px-3 py-2.5">#</th>
              {activeDays.map((d) => (
                <th key={d} className={`border-b border-line px-3 py-2.5 ${d === today ? "text-primary" : ""}`}>
                  {dayName(d, "short")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.map((slot) => (
              <tr key={slot}>
                <td className="sticky left-0 z-10 border-b border-line-subtle bg-elev-1 px-3 py-2 text-xs font-semibold text-fg-subtle tabular-nums">
                  {slot}
                </td>
                {activeDays.map((d) => {
                  const e = (entriesByDay.get(d) ?? []).find((x) => x.slotOrder === slot);
                  if (!e) return <td key={d} className="border-b border-line-subtle px-3 py-2 text-fg-faint">—</td>;
                  const isBreak = e.slotType === "BREAK";
                  return (
                    <td key={d} className={`border-b border-line-subtle px-3 py-2 align-top ${d === today ? "bg-primary/[0.04]" : ""}`}>
                      <p className={`truncate font-medium ${isBreak ? "text-amber-700 dark:text-amber-300" : "text-fg"}`}>
                        {isBreak ? t("tt.break") : e.subject || e.title}
                      </p>
                      <p className="text-[11px] tabular-nums text-fg-subtle">
                        {e.startTime}–{e.endTime}
                      </p>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Sheet>
  );
}
