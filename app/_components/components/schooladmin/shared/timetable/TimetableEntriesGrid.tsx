import { CalendarDays, Plus, Save, Trash2 } from "lucide-react";
import { EmptyState, Segmented, btnClass, fieldClass } from "../../../common/ui";
import { classLabel, type ClassOption, type EditableEntry, type TeacherOption } from "./timetableTypes";

export function TimetableEntriesGrid({
  selectedDayLabel,
  selectedDayEntries,
  selectedClass,
  teachers,
  saving,
  selectedClassId,
  onAddEntry,
  onUpdateEntry,
  onRemoveEntry,
  onSave,
}: {
  selectedDayLabel: string;
  selectedDayEntries: EditableEntry[];
  selectedClass: ClassOption | null;
  teachers: TeacherOption[];
  saving: boolean;
  selectedClassId: string;
  onAddEntry: () => void;
  onUpdateEntry: (clientId: string, patch: Partial<EditableEntry>) => void;
  onRemoveEntry: (clientId: string) => void;
  onSave: () => void;
}) {
  const cell = `${fieldClass} h-9 px-2.5`;
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-elev-1">
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <CalendarDays size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-fg">{selectedDayLabel}</h2>
            <p className="mt-0.5 text-xs text-fg-subtle">
              {classLabel(selectedClass)} · {selectedDayEntries.length} slot{selectedDayEntries.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <button type="button" onClick={onAddEntry} className={btnClass("secondary", "sm")}>
          <Plus size={14} />
          Add slot
        </button>
      </div>

      {selectedDayEntries.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={`Nothing on ${selectedDayLabel} yet`}
          description="Add periods and breaks in the order they happen."
          action={
            <button type="button" onClick={onAddEntry} className={btnClass("primary", "sm")}>
              <Plus size={14} />
              Add first slot
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="border-b border-line bg-well text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <tr>
                <th className="w-10 py-2.5 pl-5 pr-2">#</th>
                <th className="px-2 py-2.5">Type</th>
                <th className="px-2 py-2.5">Title</th>
                <th className="px-2 py-2.5">Subject</th>
                <th className="px-2 py-2.5">Start</th>
                <th className="px-2 py-2.5">End</th>
                <th className="px-2 py-2.5">Teacher</th>
                <th className="py-2.5 pl-2 pr-5">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {selectedDayEntries.map((entry, idx) => {
                const isBreak = entry.slotType === "BREAK";
                return (
                  <tr key={entry.clientId} className={isBreak ? "bg-amber-500/[0.05]" : undefined}>
                    <td className="py-2 pl-5 pr-2 text-xs font-medium text-fg-subtle tabular-nums">{idx + 1}</td>
                    <td className="px-2 py-2">
                      <Segmented<"PERIOD" | "BREAK">
                        value={isBreak ? "BREAK" : "PERIOD"}
                        onChange={(v) => onUpdateEntry(entry.clientId, { slotType: v })}
                        options={[
                          { value: "PERIOD", label: "Period" },
                          { value: "BREAK", label: "Break" },
                        ]}
                        className="[&>button]:px-2.5 [&>button]:py-1 [&>button]:text-xs"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        value={entry.title}
                        onChange={(event) => onUpdateEntry(entry.clientId, { title: event.target.value })}
                        className={`${cell} min-w-36`}
                        placeholder={isBreak ? "Lunch break" : "Period 1"}
                        aria-label={`Slot ${idx + 1} title`}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        value={entry.subject ?? ""}
                        onChange={(event) => onUpdateEntry(entry.clientId, { subject: event.target.value })}
                        disabled={isBreak}
                        className={`${cell} min-w-32`}
                        placeholder={isBreak ? "—" : "Subject"}
                        aria-label={`Slot ${idx + 1} subject`}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="time"
                        value={entry.startTime}
                        onChange={(event) => onUpdateEntry(entry.clientId, { startTime: event.target.value })}
                        className={`${cell} min-w-28 tabular-nums`}
                        aria-label={`Slot ${idx + 1} start`}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="time"
                        value={entry.endTime}
                        onChange={(event) => onUpdateEntry(entry.clientId, { endTime: event.target.value })}
                        className={`${cell} min-w-28 tabular-nums`}
                        aria-label={`Slot ${idx + 1} end`}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <select
                        value={entry.teacherId ?? ""}
                        onChange={(event) => onUpdateEntry(entry.clientId, { teacherId: event.target.value })}
                        className={`${cell} min-w-40`}
                        aria-label={`Slot ${idx + 1} teacher`}
                      >
                        <option value="">No teacher</option>
                        {teachers.map((teacher) => (
                          <option key={teacher.id} value={teacher.id}>
                            {teacher.name ?? teacher.id}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 pl-2 pr-5 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveEntry(entry.clientId)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-red-500/10 hover:text-red-600"
                        title="Remove"
                        aria-label={`Remove slot ${idx + 1}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-col gap-2 border-t border-line bg-surface/50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-fg-subtle">Saving stores every day of this class&apos;s timetable, not just {selectedDayLabel}.</p>
        <button type="button" onClick={onSave} disabled={saving || !selectedClassId} className={btnClass("primary")}>
          <Save size={16} />
          {saving ? "Saving…" : "Save timetable"}
        </button>
      </div>
    </section>
  );
}
