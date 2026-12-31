import { CalendarRange, Coffee } from "lucide-react";
import type { TimetablePayload } from "../../../timetable/TimetableGrid";
import { EmptyState, Panel } from "../../../common/ui";
import { DAYS } from "./timetableTypes";

/** Compact Mon–Sun view of the class timetable being edited. Days with no slots are hidden (Sunday usually). */
export function TimetableWeekOverview({
  timetable,
  selectedDay,
  onSelectDay,
}: {
  timetable: TimetablePayload;
  selectedDay: number;
  onSelectDay: (day: number) => void;
}) {
  const entries = timetable?.entries ?? [];
  const days = DAYS.filter((d) => d.value !== 0 || entries.some((e) => e.dayOfWeek === 0));

  return (
    <Panel title="Week at a glance" description="Live preview of what you've entered — click a day to edit it" icon={CalendarRange}>
      {entries.length === 0 ? (
        <EmptyState icon={CalendarRange} title="Nothing scheduled yet" description="Rows with a title and times appear here." />
      ) : (
        <div className="-mx-5 overflow-x-auto px-5">
          <div className="grid min-w-[880px] gap-3" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
            {days.map((day) => {
              const slots = entries
                .filter((e) => e.dayOfWeek === day.value)
                .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.slotOrder - b.slotOrder);
              const active = day.value === selectedDay;
              return (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => onSelectDay(day.value)}
                  className={`flex flex-col rounded-xl border p-2 text-left transition-colors ${
                    active ? "border-primary bg-primary/[0.04]" : "border-line hover:border-line-strong"
                  }`}
                >
                  <span className={`mb-2 px-1 text-xs font-semibold ${active ? "text-primary" : "text-fg"}`}>
                    {day.label.slice(0, 3)}
                    <span className="ml-1 font-normal text-fg-subtle">· {slots.length}</span>
                  </span>
                  {slots.length === 0 ? (
                    <span className="px-1 py-2 text-xs text-fg-faint">Free</span>
                  ) : (
                    <span className="space-y-1.5">
                      {slots.map((e) =>
                        e.slotType === "BREAK" ? (
                          <span
                            key={`${e.slotOrder}-${e.startTime}`}
                            className="flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-200"
                          >
                            <Coffee size={11} aria-hidden />
                            <span className="truncate">{e.title}</span>
                          </span>
                        ) : (
                          <span key={`${e.slotOrder}-${e.startTime}`} className="block rounded-lg bg-surface px-2 py-1.5 ring-1 ring-line">
                            <span className="block text-[10px] text-fg-subtle tabular-nums">
                              {e.startTime}–{e.endTime}
                            </span>
                            <span className="block truncate text-xs font-semibold text-fg">{e.subject || e.title}</span>
                            {e.teacher?.name ? <span className="block truncate text-[11px] text-fg-muted">{e.teacher.name}</span> : null}
                          </span>
                        )
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Panel>
  );
}
