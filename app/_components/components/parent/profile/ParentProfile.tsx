"use client";

import { useMemo, type ReactNode } from "react";
import { Download } from "lucide-react";
import ParentTimellyLoader from "../ParentTimellyLoader";
import ProfileReportTemplate from "../../pdf/ProfileReportTemplate";
import { Alert, btnClass } from "../../common/ui";
import { Stat, StatSheet, DiaryPage, DiaryHeader, StudentIdCard } from "../kit/diary";
import { useSchoolBrand } from "@/app/_components/context/SchoolBrandContext";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";
import { AcademicPerformanceChart, StudentDetailsSection, useParentProfileState } from "./shared";

export default function ParentProfile() {
  const {
    status,
    profile,
    user,
    loading,
    error,
    pdfLoading,
    pdfReportData,
    reportRef,
    examTypeFilter,
    setExamTypeFilter,
    academicYear,
    marks,
    filteredPerformance,
    attendancePct,
    overallGrade,
    homeworkTotal,
    pendingHomework,
    profileReportPreview,
    generatePdf,
  } = useParentProfileState();
  const { t } = useParentT();
  const brand = useSchoolBrand();

  const examTypeOptions = useMemo(() => {
    const types = new Set<string>();
    marks.forEach((m) => m.examType?.trim() && types.add(m.examType.trim()));
    return ["ALL", ...Array.from(types).sort()];
  }, [marks]);

  let content: ReactNode = null;

  if (status === "loading" || loading) {
    content = <ParentTimellyLoader preset="profile" className="w-full" />;
  } else if (error && !profile) {
    content = <Alert tone="error">{t("common.loadFailed")}</Alert>;
  } else if (profile) {
    const s = profile.student;
    const photoUrl = s.photoUrl || user?.photoUrl || null;
    const hasAttendance = profile.attendanceTrends.some((t) => t.total > 0);

    content = (
      <DiaryPage>
        <DiaryHeader
          eyebrow={t("common.yourChild")}
          title={t("profile.title")}
          description={t("profile.desc")}
          actions={
            <button onClick={() => void generatePdf()} disabled={pdfLoading} type="button" className={btnClass("secondary")}>
              <Download size={16} />
              {pdfLoading ? t("common.preparing") : t("common.downloadReport")}
            </button>
          }
        />

        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-8">
          <StudentIdCard
            className="mx-auto lg:mx-0"
            name={s.name || t("common.student")}
            photoUrl={photoUrl}
            classLabel={s.class?.displayName}
            rollNo={s.rollNo}
            admissionNo={s.admissionNumber}
            academicYear={academicYear}
            schoolName={brand.name}
            logoUrl={brand.logoUrl}
            status={s.status}
          />
          <StatSheet cols={2} className="h-full">
            <Stat
              label={t("profile.kpi.grade")}
              value={overallGrade}
              hint={filteredPerformance.length ? t("profile.kpi.acrossSubjects", { n: filteredPerformance.length }) : t("common.noMarksYet")}
            />
            <Stat
              label={t("nav.attendance")}
              value={hasAttendance ? `${attendancePct}%` : "—"}
              tone={!hasAttendance ? "navy" : attendancePct >= 75 ? "green" : "red"}
              hint={hasAttendance ? t("common.thisYear") : t("profile.kpi.noAttendance")}
            />
            <Stat label={t("profile.kpi.hwAssigned")} value={homeworkTotal} hint={t("common.thisYear")} />
            <Stat
              label={t("profile.kpi.hwPending")}
              value={pendingHomework}
              tone={pendingHomework > 0 ? "gold" : "green"}
              hint={pendingHomework > 0 ? t("profile.kpi.notSubmitted") : t("profile.kpi.caughtUp")}
            />
          </StatSheet>
        </div>

        <AcademicPerformanceChart
          filteredPerformance={filteredPerformance}
          examTypeOptions={examTypeOptions}
          examTypeFilter={examTypeFilter}
          onExamTypeFilterChange={setExamTypeFilter}
        />

        <StudentDetailsSection student={s} userMobile={user?.mobile} />
      </DiaryPage>
    );
  }

  return (
    <>
      {content}
      {profileReportPreview ? <ProfileReportTemplate ref={reportRef} data={pdfReportData ?? profileReportPreview} /> : null}
    </>
  );
}
