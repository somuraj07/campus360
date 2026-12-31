import { Coffee, Clock, UserCheck, XCircle } from "lucide-react";
import { KpiCard, KpiGrid } from "../../../common/ui";

export function TeacherAttendanceStatCards({
  presentCount,
  teachersCount,
  onLeaveCount,
  lateCount,
  absentCount,
}: {
  presentCount: number;
  teachersCount: number;
  onLeaveCount: number;
  lateCount: number;
  absentCount: number;
}) {
  const pct = teachersCount > 0 ? Math.round((presentCount / teachersCount) * 100) : 0;
  return (
    <KpiGrid>
      <KpiCard
        label="Present"
        value={
          <>
            {presentCount}
            <span className="ml-1 text-base font-medium text-fg-subtle">/ {teachersCount}</span>
          </>
        }
        icon={UserCheck}
        tone="green"
        hint={teachersCount > 0 ? `${pct}% of staff` : "No teachers yet"}
      />
      <KpiCard label="Late" value={lateCount} icon={Clock} tone="sky" hint="Arrived after start time" />
      <KpiCard label="On leave" value={onLeaveCount} icon={Coffee} tone="gold" hint="Approved or planned" />
      <KpiCard label="Absent" value={absentCount} icon={XCircle} tone="red" hint="Unplanned" />
    </KpiGrid>
  );
}
