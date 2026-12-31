"use client";

import { GraduationCap, UserPlus } from "lucide-react";
import TimellyLoader from "../../common/TimellyLoader";
import { EmptyState, Panel, btnClass, fieldClass, fieldLabelClass } from "../../common/ui";
import { useAppointTeacherState } from "./shared";
import { AppointTeacherTable } from "./shared";
import { AppointTeacherMobileList } from "./shared";

type AppointTeacherProps = {
  schoolId?: string | null;
  /** After assign/remove class teacher, refresh the main teachers list / stats. */
  onRosterChange?: () => void;
};

/* ================= COMPONENT ================= */
export default function AppointTeacher({ schoolId, onRosterChange }: AppointTeacherProps) {
  const {
    classes,
    loading,
    selectedClassId,
    setSelectedClassId,
    selectedTeacherId,
    setSelectedTeacherId,
    assigning,
    removingId,
    editingClassId,
    appointments,
    classOptions,
    teacherOptions,
    handleAssign,
    handleEdit,
    handleRemove,
    cancelEdit,
  } = useAppointTeacherState({ schoolId, onRosterChange });

  return (
    <Panel
      title="Class teachers"
      description="One class teacher per class"
      icon={GraduationCap}
      bodyClassName="p-0"
    >
      <div className="border-b border-line px-5 py-4">
        {loading && classes.length === 0 ? (
          <TimellyLoader compact bare title="Loading appointments" steps={["Classes", "Teachers", "Assignments"]} />
        ) : (
          <form
            className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              handleAssign();
            }}
          >
            <label className="block">
              <span className={fieldLabelClass}>Class</span>
              <select value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)} className={fieldClass}>
                <option value="">Select class</option>
                {classOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={fieldLabelClass}>Teacher</span>
              <select value={selectedTeacherId} onChange={(e) => setSelectedTeacherId(e.target.value)} className={fieldClass}>
                <option value="">Select teacher</option>
                {teacherOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              {editingClassId ? (
                <button type="button" onClick={cancelEdit} className={`${btnClass("ghost")} h-11`}>
                  Cancel
                </button>
              ) : null}
              <button
                type="submit"
                disabled={!selectedClassId || !selectedTeacherId || assigning}
                className={`${btnClass("primary")} h-11 flex-1 sm:flex-none`}
              >
                <UserPlus size={16} />
                {assigning ? (editingClassId ? "Updating…" : "Assigning…") : editingClassId ? "Update" : "Assign"}
              </button>
            </div>
          </form>
        )}
      </div>

      {appointments.length === 0 && !loading ? (
        <EmptyState icon={GraduationCap} title="No class teachers assigned" description="Pick a class and a teacher above." />
      ) : (
        <>
          <AppointTeacherTable appointments={appointments} removingId={removingId} onEdit={handleEdit} onRemove={handleRemove} />
          <AppointTeacherMobileList appointments={appointments} removingId={removingId} onEdit={handleEdit} onRemove={handleRemove} />
        </>
      )}
    </Panel>
  );
}
