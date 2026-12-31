"use client";

import { Download, Loader2 } from "lucide-react";
import { Alert, btnClass } from "../../common/ui";
import { Sheet, DiaryPage, DiaryHeader } from "../kit/diary";
import { SplitBar } from "../../common/charts/SplitBar";
import ParentTimellyLoader from "../ParentTimellyLoader";
import AttendanceReportTemplate from "../../pdf/AttendanceReportTemplate";
import {
  AttendanceCalendarSection,
  AttendanceStatCardsSection,
  SelectedDaySection,
  useParentAttendanceState,
} from "./shared";
import { fromDateKey } from "./attendanceUtils";
import { monthYear } from "@/app/_components/i18n/parent/format";
import { currentAcademicYearLabel } from "@/lib/school/resolveSchoolBrand";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

export default function ParentAttendanceTab() {
  const {
    monthCursor,
    setMonthCursor,
    setSelectedDateKey,
    loading,
    error,
    loadAttendance,
    generatingPdf,
    handleDownloadReport,
    studentName,
    studentClassLabel,
    selectedDateKey,
    academicYearSummary,
    monthSummary,
    calendarCells,
    selectedDayStatus,
    selectedDayRecords,
    mounted,
    reportRef,
    pdfReportData,
    reportData,
  } = useParentAttendanceState();
  const { t, locale } = useParentT();
  const ay = currentAcademicYearLabel();
  const subtitle = studentClassLabel
    ? t("att.subtitleClass", { name: studentName || t("common.yourChild"), cls: studentClassLabel, ay })
    : t("att.subtitle", { name: studentName || t("common.yourChild"), ay });
  const selectedDate = fromDateKey(selectedDateKey);
  const selectedDayLabel = selectedDate
    ? selectedDate.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : "—";

  const header = (actions?: React.ReactNode) => (
    <DiaryHeader eyebrow={t("common.yourChild")} title={t("nav.attendance")} description={subtitle} actions={actions} />
  );

  if (loading) {
    return (
      <DiaryPage>
        {header()}
        <ParentTimellyLoader preset="attendance" className="w-full" />
      </DiaryPage>
    );
  }

  if (error) {
    return (
      <DiaryPage>
        {header()}
        <Alert tone="error">
          <p className="font-semibold">{t("att.loadError")}</p>
          <p className="mt-1">{t("common.loadFailed")}</p>
          <button type="button" onClick={loadAttendance} className={`${btnClass("secondary", "sm")} mt-3`}>
            {t("common.tryAgain")}
          </button>
        </Alert>
      </DiaryPage>
    );
  }

  return (
    <DiaryPage>
      {header(
        mounted ? (
          <button type="button" onClick={handleDownloadReport} disabled={generatingPdf} className={btnClass("secondary")}>
            {generatingPdf ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {t("common.downloadReport")}
          </button>
        ) : null
      )}

      <AttendanceStatCardsSection summary={academicYearSummary} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="lg:col-span-2">
          <AttendanceCalendarSection
            monthCursor={monthCursor}
            setMonthCursor={setMonthCursor}
            calendarCells={calendarCells}
            onSelectDate={setSelectedDateKey}
          />
        </div>
        <div className="space-y-6 lg:space-y-8">
          <Sheet title={monthYear(monthCursor, locale)} description={t("att.month.summary")}>
            {monthSummary.total > 0 ? (
              <>
                <p className="mb-4 font-display text-[36px] font-medium leading-none tracking-tight text-fg tabular-nums">
                  {monthSummary.presentRate.toFixed(0)}%
                  <span className="ml-2 text-xs font-normal tracking-normal text-fg-subtle">{t("att.month.present")}</span>
                </p>
                <SplitBar
                  segments={[
                    { key: "p", label: t("att.status.PRESENT"), value: monthSummary.present, colour: "rgb(16 185 129)" },
                    { key: "l", label: t("att.status.LATE"), value: monthSummary.late, colour: "rgb(249 115 22)" },
                    { key: "a", label: t("att.status.ABSENT"), value: monthSummary.absent, colour: "rgb(239 68 68)" },
                  ]}
                  format={(n) => t(n === 1 ? "common.dayCount" : "common.daysCount", { n })}
                />
              </>
            ) : (
              <p className="text-sm text-fg-subtle">{t("att.month.none")}</p>
            )}
          </Sheet>
          <SelectedDaySection
            selectedDayLabel={selectedDayLabel}
            selectedDayStatus={selectedDayStatus}
            selectedDayRecords={selectedDayRecords}
          />
        </div>
      </div>

      {mounted ? <AttendanceReportTemplate ref={reportRef} data={pdfReportData ?? reportData} /> : null}
    </DiaryPage>
  );
}
