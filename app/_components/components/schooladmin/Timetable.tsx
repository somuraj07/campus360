"use client";

import { SaPage, SaPageHeader, SelectInput, Alert } from "../common/ui";
import TimellyLoader from "../common/TimellyLoader";
import { useTimetableState, TimetableEntriesGrid, TimetableWeekOverview, classLabel, DAYS } from "./shared/timetable";

export default function SchoolAdminTimetableTab() {
  const {
    classes,
    teachers,
    selectedClassId,
    setSelectedClassId,
    selectedDay,
    setSelectedDay,
    loading,
    loadingTimetable,
    saving,
    error,
    success,
    selectedClass,
    selectedDayLabel,
    previewTimetable,
    selectedDayEntries,
    entryCountByDay,
    addEntry,
    updateEntry,
    removeEntry,
    handleSave,
  } = useTimetableState();

  if (loading) {
    return (
      <TimellyLoader
        title="Loading timetable"
        steps={["Classes", "Teachers", "Schedules"]}
      />
    );
  }

  return (
    <SaPage>
      <SaPageHeader
        eyebrow="Academics"
        title="Timetable"
        description="Pick a class and a day, then set its periods and breaks."
        actions={
          <div className="w-full sm:w-64">
            <SelectInput
              value={selectedClassId}
              onChange={(event) => setSelectedClassId(event.target.value)}
              aria-label="Class"
            >
              {classes.map((classRow) => (
                <option key={classRow.id} value={classRow.id}>
                  {classLabel(classRow)}
                </option>
              ))}
            </SelectInput>
          </div>
        }
      />

      <nav
        role="tablist"
        aria-label="Day"
        className="sticky top-0 z-20 -mx-1 flex gap-1 overflow-x-auto border-b border-line bg-canvas/95 px-1 backdrop-blur supports-[backdrop-filter]:bg-canvas/80"
      >
        {DAYS.map((day) => {
          const count = entryCountByDay.get(day.value) ?? 0;
          const active = selectedDay === day.value;
          return (
            <button
              key={day.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedDay(day.value)}
              className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
                active ? "border-primary text-fg" : "border-transparent text-fg-subtle hover:border-line-strong hover:text-fg"
              }`}
            >
              {day.label}
              <span
                className={`rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums ${
                  active ? "bg-primary/10 text-primary" : count ? "bg-elev-2 text-fg-subtle" : "text-fg-faint"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </nav>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}
      {loadingTimetable ? <Alert tone="info">Loading {classLabel(selectedClass)}&apos;s timetable…</Alert> : null}

      <TimetableEntriesGrid
        selectedDayLabel={selectedDayLabel}
        selectedDayEntries={selectedDayEntries}
        selectedClass={selectedClass}
        teachers={teachers}
        saving={saving}
        selectedClassId={selectedClassId}
        onAddEntry={() => addEntry()}
        onUpdateEntry={updateEntry}
        onRemoveEntry={removeEntry}
        onSave={() => void handleSave()}
      />

      <TimetableWeekOverview timetable={previewTimetable} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
    </SaPage>
  );
}
