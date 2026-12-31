"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, LEGEND_STATUSES, STATUS_META, type CalendarCell } from "../attendanceUtils";
import { monthYear, weekdayName } from "@/app/_components/i18n/parent/format";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

const NAV_BTN =
  "flex h-9 w-9 items-center justify-center rounded-lg text-on-primary/85 transition-colors duration-150 hover:bg-on-primary/15 hover:text-on-primary";

/** The month as a wall calendar: a bound header in the school colour, one marked disc per day. */
export function AttendanceCalendarSection({
  monthCursor,
  setMonthCursor,
  calendarCells,
  onSelectDate,
}: {
  monthCursor: Date;
  setMonthCursor: (updater: (prev: Date) => Date) => void;
  calendarCells: CalendarCell[];
  onSelectDate: (key: string) => void;
}) {
  const { t, locale } = useParentT();
  const now = new Date();
  const isCurrentMonth = monthCursor.getMonth() === now.getMonth() && monthCursor.getFullYear() === now.getFullYear();

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-elev-1">
      <div className="relative bg-primary px-4 pb-4 pt-6 text-on-primary sm:px-6">
        {/* binding holes */}
        <div className="absolute inset-x-0 top-2 flex justify-center gap-10 sm:gap-16" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-2 w-2 rounded-full bg-black/30 shadow-[inset_0_1px_1px_rgba(0,0,0,0.4)]" />
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate font-display text-[24px] font-medium leading-tight tracking-tight sm:text-[28px]">
              {monthYear(monthCursor, locale)}
            </h2>
            <p className="mt-0.5 text-xs opacity-80">{t("att.cal.tapHint")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {!isCurrentMonth && (
              <button
                type="button"
                onClick={() => setMonthCursor(() => new Date(now.getFullYear(), now.getMonth(), 1))}
                className="h-9 rounded-lg px-3 text-xs font-semibold text-on-primary/85 transition-colors duration-150 hover:bg-on-primary/15 hover:text-on-primary"
              >
                {t("common.today")}
              </button>
            )}
            <button type="button" aria-label={t("att.cal.prev")} onClick={() => setMonthCursor((prev) => addMonths(prev, -1))} className={NAV_BTN}>
              <ChevronLeft size={18} />
            </button>
            <button type="button" aria-label={t("att.cal.next")} onClick={() => setMonthCursor((prev) => addMonths(prev, 1))} className={NAV_BTN}>
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-6">
        <div className="grid grid-cols-7 text-center text-xs font-medium text-fg-subtle">
          {[0, 1, 2, 3, 4, 5, 6].map((day) => (
            <div key={day} className="truncate py-2">
              {weekdayName(day, locale, "short")}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1 border-t border-line-subtle pt-2">
          {calendarCells.map((cell) => {
            if (cell.isPlaceholder) return <div key={cell.key} className="h-11 sm:h-14" aria-hidden="true" />;
            const meta = STATUS_META[cell.status];
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => onSelectDate(cell.key)}
                aria-pressed={cell.isSelected}
                aria-label={`${cell.day}: ${t(`att.status.${cell.status}`)}`}
                className="group relative flex h-11 items-center justify-center outline-none sm:h-14"
              >
                <span
                  className={[
                    "flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-[box-shadow,transform] duration-150 group-active:scale-95 sm:h-11 sm:w-11 sm:text-[15px]",
                    meta.discClass,
                    cell.isSelected
                      ? "ring-2 ring-primary ring-offset-2 ring-offset-elev-1"
                      : "group-hover:ring-2 group-hover:ring-line-strong group-focus-visible:ring-2 group-focus-visible:ring-primary",
                  ].join(" ")}
                >
                  {cell.day}
                </span>
                {cell.isToday && <span className="absolute bottom-0 h-1 w-4 rounded-full bg-accent" aria-hidden />}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4">
          {LEGEND_STATUSES.map((status) => (
            <span key={status} className="inline-flex items-center gap-2 text-xs text-fg-muted">
              <span className={`h-3 w-3 rounded-full ${STATUS_META[status].discClass}`} aria-hidden />
              {t(`att.status.${status}`)}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
