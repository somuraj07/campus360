"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { SaPage, SaPageHeader, btnClass } from "../common/ui";
import AppointTeacher from "./teachersTab/AppointTeacher";
import TeachersList from "./teachersTab/TeachersList";
import EditTeacher from "./teachersTab/EditTeacher";
import { useTeachersTabState, TeacherAttendanceStatCards, DailyAttendanceCard } from "./shared/teachersTab";

type TeachersView = "attendance" | "roster" | "class-teachers";
const TABS: { value: TeachersView; label: string }[] = [
  { value: "attendance", label: "Attendance" },
  { value: "roster", label: "All teachers" },
  { value: "class-teachers", label: "Class teachers" },
];

const SchoolAdminTeacherTab = () => {
  const [view, setView] = useState<TeachersView>("attendance");
  const {
    schoolId,
    searchTerm,
    setSearchTerm,
    teachers,
    teachersLoading,
    teachersRevalidating,
    editingTeacher,
    setEditingTeacher,
    attendanceDate,
    setAttendanceDate,
    attendanceMap,
    attendanceLoading,
    saveAttendanceLoading,
    pdfLoading,
    refreshTeachers,
    filteredTeachers,
    safePage,
    totalPages,
    pagedTeachers,
    setPage,
    handleDelete,
    handleEditTeacher,
    handleSaveTeacher,
    setTeacherAttendance,
    markAllPresent,
    saveAttendance,
    presentCount,
    onLeaveCount,
    lateCount,
    absentCount,
    overallPct,
    downloadReportAsPdf,
  } = useTeachersTabState();

  return (
    <SaPage>
      <SaPageHeader
        eyebrow="Staff"
        title="Teachers"
        description={
          teachersRevalidating
            ? "Overview of teaching staff — updating…"
            : "Daily attendance, the staff list and class teacher assignments"
        }
        actions={
          <button
            type="button"
            onClick={() => void downloadReportAsPdf()}
            disabled={pdfLoading || teachers.length === 0}
            className={btnClass("secondary")}
          >
            <Download size={16} /> {pdfLoading ? "Generating…" : "Download PDF"}
          </button>
        }
      />

      <TeacherAttendanceStatCards
        presentCount={presentCount}
        teachersCount={teachers.length}
        onLeaveCount={onLeaveCount}
        lateCount={lateCount}
        absentCount={absentCount}
      />

      <nav
        role="tablist"
        aria-label="Teacher sections"
        className="sticky top-0 z-20 -mx-1 flex gap-1 overflow-x-auto border-b border-line bg-canvas/95 px-1 backdrop-blur supports-[backdrop-filter]:bg-canvas/80"
      >
        {TABS.map((t) => {
          const active = view === t.value;
          const count = t.value === "roster" ? teachers.length : null;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(t.value)}
              className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
                active ? "border-primary text-fg" : "border-transparent text-fg-subtle hover:border-line-strong hover:text-fg"
              }`}
            >
              {t.label}
              {count ? (
                <span
                  className={`rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums ${
                    active ? "bg-primary/10 text-primary" : "bg-elev-2 text-fg-subtle"
                  }`}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Panels stay mounted so unsaved attendance and form input survive tab switches. */}
      <div role="tabpanel" hidden={view !== "attendance"}>
        <DailyAttendanceCard
          attendanceDate={attendanceDate}
          onAttendanceDateChange={setAttendanceDate}
          overallPct={overallPct}
          presentCount={presentCount}
          teachersCount={teachers.length}
          onMarkAllPresent={markAllPresent}
          teachersLoading={teachersLoading}
          teachers={teachers}
          attendanceMap={attendanceMap}
          attendanceLoading={attendanceLoading}
          onTeacherAttendanceChange={setTeacherAttendance}
          saveAttendanceLoading={saveAttendanceLoading}
          onSaveAttendance={() => void saveAttendance()}
        />
      </div>

      <div role="tabpanel" hidden={view !== "roster"} className="min-w-0">
        <TeachersList
          teachersLoading={teachersLoading && teachers.length === 0}
          filteredTeachers={filteredTeachers}
          pagedTeachers={pagedTeachers}
          attendanceDate={attendanceDate}
          overallPct={overallPct}
          presentCount={presentCount}
          teachersCount={teachers.length}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          page={safePage}
          totalPages={totalPages}
          setPage={setPage}
          onDelete={handleDelete}
          onEditTeacher={handleEditTeacher}
        />
      </div>

      <div role="tabpanel" hidden={view !== "class-teachers"} className="min-w-0">
        <AppointTeacher schoolId={schoolId} onRosterChange={() => refreshTeachers()} />
      </div>

      {editingTeacher && (
        <EditTeacher
          teacher={editingTeacher}
          onClose={() => setEditingTeacher(null)}
          onSave={(t) => {
            handleSaveTeacher(t);
            setEditingTeacher(null);
            refreshTeachers();
          }}
        />
      )}
    </SaPage>
  );
};
export default SchoolAdminTeacherTab;
