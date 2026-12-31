"use client";

import { Sheet, Stamp } from "../../kit/diary";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";
import { normalizeStatus, STATUS_META, type AttendanceRecord, type DayStatus } from "../attendanceUtils";

function StatusPill({ status, children }: { status: DayStatus; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_META[status].cardBg} ${STATUS_META[status].textClass}`}>
      {children}
    </span>
  );
}

export function SelectedDaySection({
  selectedDayLabel,
  selectedDayStatus,
  selectedDayRecords,
}: {
  selectedDayLabel: string;
  selectedDayStatus: DayStatus;
  selectedDayRecords: AttendanceRecord[];
}) {
  const { t } = useParentT();
  return (
    <Sheet
      title={selectedDayLabel}
            actions={
        selectedDayStatus === "PRESENT" ? (
          <Stamp tone="green">{t("att.status.PRESENT")}</Stamp>
        ) : (
          <StatusPill status={selectedDayStatus}>{t(`att.status.${selectedDayStatus}`)}</StatusPill>
        )
      }
      bodyClassName=""
    >
      {selectedDayRecords.length ? (
        <ul className="divide-y divide-line-subtle">
          {selectedDayRecords.map((record) => {
            const status = normalizeStatus(record.status) ?? "PRESENT";
            return (
              <li key={record.id} className="flex items-center justify-between px-4 py-2.5 text-sm sm:px-6">
                <span className="text-fg-muted">{t("att.day.period", { n: record.period })}</span>
                <StatusPill status={status}>{t(`att.status.${status}`)}</StatusPill>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-4 py-6 text-sm sm:px-6 text-fg-subtle">
          {selectedDayStatus === "WEEKEND" ? t("att.day.noSchool") : t("att.day.noRecords")}
        </p>
      )}
    </Sheet>
  );
}
