import { CalendarCheck, CheckCheck, Save } from "lucide-react";
import TimellyLoader from "../../../common/TimellyLoader";
import { EmptyState, InitialsAvatar, btnClass, fieldClass } from "../../../common/ui";
import type { TeacherRow } from "../../teachersTab/TeachersList";
import { ATTENDANCE_STATUSES, todayStr, type AttendanceStatus } from "./teachersTabHelpers";

const STATUS_UI: Record<AttendanceStatus, { label: string; short: string; active: string }> = {
  PRESENT: { label: "Present", short: "P", active: "bg-emerald-600 text-white" },
  ABSENT: { label: "Absent", short: "A", active: "bg-red-600 text-white" },
  LATE: { label: "Late", short: "L", active: "bg-sky-600 text-white" },
  ON_LEAVE: { label: "On leave", short: "OL", active: "bg-amber-500 text-white" },
};

export function DailyAttendanceCard({
  attendanceDate,
  onAttendanceDateChange,
  overallPct,
  presentCount,
  teachersCount,
  onMarkAllPresent,
  teachersLoading,
  teachers,
  attendanceMap,
  attendanceLoading,
  onTeacherAttendanceChange,
  saveAttendanceLoading,
  onSaveAttendance,
}: {
  attendanceDate: string;
  onAttendanceDateChange: (v: string) => void;
  overallPct: number;
  presentCount: number;
  teachersCount: number;
  onMarkAllPresent: () => void;
  teachersLoading: boolean;
  teachers: TeacherRow[];
  attendanceMap: Record<string, AttendanceStatus>;
  attendanceLoading: boolean;
  onTeacherAttendanceChange: (teacherId: string, status: AttendanceStatus) => void;
  saveAttendanceLoading: boolean;
  onSaveAttendance: () => void;
}) {
  const isToday = attendanceDate === todayStr();
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-elev-1">
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CalendarCheck size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-fg">{isToday ? "Today's attendance" : "Attendance"}</h2>
            <p className="mt-0.5 text-xs text-fg-subtle">
              <span className="font-medium text-fg tabular-nums">{overallPct}%</span> present ({presentCount}/{teachersCount})
              {attendanceLoading && teachers.length > 0 ? " · updating…" : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={attendanceDate}
            onChange={(e) => onAttendanceDateChange(e.target.value)}
            aria-label="Attendance date"
            className={`${fieldClass} h-9 w-auto`}
          />
          <button type="button" onClick={onMarkAllPresent} className={btnClass("secondary", "sm")}>
            <CheckCheck size={14} />
            All present
          </button>
        </div>
      </div>

      {teachersLoading && teachers.length === 0 ? (
        <div className="p-5">
          <TimellyLoader compact title="Loading teachers" steps={["Teacher list", "Attendance", "Roster"]} />
        </div>
      ) : teachers.length === 0 ? (
        <EmptyState title="No teachers yet" description="Add teachers to start marking attendance." />
      ) : (
        <ul className="grid grid-cols-1 divide-y divide-line-subtle lg:grid-cols-2 lg:divide-y-0 lg:[&>li:nth-child(n+3)]:border-t lg:[&>li:nth-child(odd)]:border-r lg:[&>li]:border-line-subtle">
          {teachers.map((t) => {
            const status = attendanceMap[t.id] || "PRESENT";
            return (
              <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                <InitialsAvatar name={t.name} src={t.avatar} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-fg">{t.name}</p>
                  <p className="truncate font-mono text-xs text-fg-subtle">{t.teacherId}</p>
                </div>
                <div role="radiogroup" aria-label={`Attendance for ${t.name}`} className="flex shrink-0 rounded-lg border border-line bg-elev-2 p-0.5">
                  {ATTENDANCE_STATUSES.map((s) => {
                    const on = status === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        title={STATUS_UI[s].label}
                        onClick={() => onTeacherAttendanceChange(t.id, s)}
                        className={`min-w-[2.25rem] rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                          on ? STATUS_UI[s].active : "text-fg-subtle hover:text-fg"
                        }`}
                      >
                        {STATUS_UI[s].short}
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-col gap-2 border-t border-line bg-surface/50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-fg-subtle">P present · A absent · L late · OL on leave</p>
        <button type="button" onClick={onSaveAttendance} disabled={saveAttendanceLoading} className={btnClass("primary")}>
          <Save size={16} />
          {saveAttendanceLoading ? "Saving…" : isToday ? "Save today's attendance" : `Save for ${attendanceDate}`}
        </button>
      </div>
    </section>
  );
}
