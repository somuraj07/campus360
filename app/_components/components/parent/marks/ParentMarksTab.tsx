'use client';

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useSession } from "next-auth/react";
import {
  fetchParentMarks,
  loadParentAnalytics,
  peekParentAnalytics,
  peekParentPortalAny,
} from "@/lib/parent/loadParentPortal";
import { Download, GraduationCap, Loader2 } from "lucide-react";
import { useParentT, type MsgKey } from "@/app/_components/i18n/parent/ParentI18n";
import { EmptyState, Segmented, btnClass } from "../../common/ui";
import { GradeCircle, Meter, Sheet, DiaryPage, DiaryHeader } from "../kit/diary";
import ParentTimellyLoader from "../ParentTimellyLoader";
import { downloadParentPortalPdf } from "@/lib/parent/downloadParentPortalPdf";
import { currentAcademicYearLabel, resolveSchoolBrand, type SchoolBrand } from "@/lib/school/resolveSchoolBrand";
import MarksReportTemplate, { type MarksReportData } from "../../pdf/MarksReportTemplate";

interface Mark {
  id: string;
  subject: string;
  marks: number;
  totalMarks: number;
  grade: string | null;
   examType?: string | null;
  createdAt?: string;
}

interface StudentInfo {
  name: string;
  class: string;
  section: string | null;
  photoUrl: string | null;
  rollNo?: string;
}

function calculateGrade(percentage: number): string {
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B+";
  if (percentage >= 60) return "B";
  if (percentage >= 50) return "C+";
  if (percentage >= 40) return "C";
  return "D";
}

function gradeLabelKey(percentage: number): MsgKey {
  if (percentage >= 90) return "mk.gl.excellent";
  if (percentage >= 80) return "mk.gl.veryGood";
  if (percentage >= 70) return "mk.gl.good";
  if (percentage >= 60) return "mk.gl.average";
  if (percentage >= 50) return "mk.gl.belowAverage";
  return "mk.gl.needsImprovement";
}

/** Marks can be fractional (e.g. 47.5) — show them exactly, without trailing zeros. */
function formatMarks(n: number) {
  return Number.isFinite(n) ? String(Number(n.toFixed(2))) : "0";
}

export default function ParentMarksTab() {
  const { data: session } = useSession();
  const { t } = useParentT();
  const userWithSchoolName = session?.user as { schoolName?: unknown } | undefined;
  const sessionSchoolName =
    typeof userWithSchoolName?.schoolName === "string" ? userWithSchoolName.schoolName : "";
  const sessionStudentId = session?.user?.studentId ?? null;
  const peekedMarks = peekParentPortalAny<{ marks: Mark[] }>("marks", "all");
  const peekedAnalytics = peekParentAnalytics(sessionStudentId);
  const [marks, setMarks] = useState<Mark[]>(() => peekedMarks?.marks ?? []);
  const [studentInfo, setStudentInfo] = useState<StudentInfo | null>(() => {
    const student = peekedAnalytics?.student;
    if (!student) return null;
    const classParts = typeof student.class === "string" ? student.class.split(" • ") : [];
    return {
      name: student.name || "Student",
      class: classParts[0] || "",
      section: classParts[1] || null,
      photoUrl: student.photoUrl || null,
      rollNo: student.rollNo || undefined,
    };
  });
  const [schoolName, setSchoolName] = useState(
    peekedAnalytics?.student?.schoolName?.trim() || sessionSchoolName || ""
  );
  const [loading, setLoading] = useState(!(peekedMarks?.marks?.length || peekedAnalytics));
  const [examTypeFilter, setExamTypeFilter] = useState<string>("ALL");
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [schoolBrand, setSchoolBrand] = useState<SchoolBrand | null>(null);
  const [pdfReportData, setPdfReportData] = useState<MarksReportData | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void resolveSchoolBrand().then(setSchoolBrand);
  }, []);

  useEffect(() => {
    if (!sessionStudentId) {
      setLoading(false);
      return;
    }

    (async () => {
      try {
        const [marksData, analyticsData] = await Promise.all([
          fetchParentMarks(sessionStudentId),
          loadParentAnalytics(sessionStudentId),
        ]);

        setMarks((marksData.marks || []) as Mark[]);

        const student = analyticsData.student;

        if (student) {
          const classParts = typeof student.class === "string" ? student.class.split(" • ") : [];
          setStudentInfo({
            name: student.name || "Student",
            class: classParts[0] || "",
            section: classParts[1] || null,
            photoUrl: student.photoUrl || null,
            rollNo: student.rollNo || undefined,
          });
          if (typeof student.schoolName === "string" && student.schoolName.trim()) {
            setSchoolName(student.schoolName.trim());
          }
        }
      } catch (e) {
        console.error("Failed to load marks:", e);
      } finally {
        setLoading(false);
      }
    })();
  }, [sessionStudentId]);

  const examTypeOptions = useMemo(() => {
    const types = new Set<string>();
    marks.forEach((m) => {
      if (m.examType && m.examType.trim()) {
        types.add(m.examType.trim());
      }
    });
    return ["ALL", ...Array.from(types).sort()];
  }, [marks]);

  const filteredMarks = useMemo(() => {
    if (examTypeFilter === "ALL") return marks;
    return marks.filter(
      (m) => (m.examType || "").trim() === examTypeFilter
    );
  }, [marks, examTypeFilter]);

  const stats = useMemo(() => {
    if (filteredMarks.length === 0) {
      return {
        overallScore: 0,
        overallGrade: "N/A",
        gradeLabel: "common.noMarksYet" as MsgKey,
        totalMarks: 0,
        totalMaxMarks: 0,
      };
    }

    const totalMarks = filteredMarks.reduce((sum, m) => sum + m.marks, 0);
    const totalMaxMarks = filteredMarks.reduce(
      (sum, m) => sum + m.totalMarks,
      0
    );
    const overallScore = totalMaxMarks > 0 ? (totalMarks / totalMaxMarks) * 100 : 0;
    const overallGrade = calculateGrade(overallScore);
    const gradeLabel = gradeLabelKey(overallScore);

    return {
      overallScore: Math.round(overallScore * 10) / 10,
      overallGrade,
      gradeLabel,
      totalMarks: Number(totalMarks.toFixed(2)),
      totalMaxMarks: Number(totalMaxMarks.toFixed(2)),
    };
  }, [filteredMarks]);

  const studentName = studentInfo?.name || "Student";

  // One row per subject: the sum of every mark in the current filter (matches the overall score).
  const subjectRows = useMemo(() => {
    const map = new Map<string, { marks: number; total: number; grades: Set<string> }>();
    for (const m of filteredMarks) {
      const row = map.get(m.subject) ?? { marks: 0, total: 0, grades: new Set<string>() };
      row.marks += m.marks;
      row.total += m.totalMarks;
      if (m.grade) row.grades.add(m.grade);
      map.set(m.subject, row);
    }
    return Array.from(map.entries())
      .map(([subject, r]) => {
        const pct = r.total > 0 ? Math.round((r.marks / r.total) * 100) : 0;
        // A teacher-entered grade is only meaningful when there's exactly one for the subject.
        const grade = r.grades.size === 1 ? [...r.grades][0] : calculateGrade(pct);
        return { subject, marks: r.marks, total: r.total, pct, grade };
      })
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [filteredMarks]);

  const best = useMemo(
    () => (subjectRows.length > 1 ? subjectRows.reduce((a, b) => (b.pct > a.pct ? b : a)) : null),
    [subjectRows]
  );

  const examColumns = useMemo(() => examTypeOptions.filter((o) => o !== "ALL"), [examTypeOptions]);
  const examGrid = useMemo(() => {
    const grid = new Map<string, Map<string, { marks: number; total: number }>>();
    for (const m of marks) {
      const exam = (m.examType || "").trim();
      if (!exam) continue;
      const row = grid.get(m.subject) ?? new Map();
      const cell = row.get(exam) ?? { marks: 0, total: 0 };
      cell.marks += m.marks;
      cell.total += m.totalMarks;
      row.set(exam, cell);
      grid.set(m.subject, row);
    }
    return grid;
  }, [marks]);

  const reportData: MarksReportData = useMemo(
    () => ({
      schoolName: schoolBrand?.name || schoolName,
      schoolLogo: schoolBrand?.logo,
      schoolAddress: schoolBrand?.address,
      studentName,
      studentClass: studentInfo?.class || "N/A",
      academicYear: currentAcademicYearLabel(),
      dateGenerated: new Date(),
      overallScore: stats.overallScore,
      overallGrade: stats.overallGrade,
      totalMarks: stats.totalMarks,
      totalMaxMarks: stats.totalMaxMarks,
      marks: filteredMarks.map((m) => ({
        subject: m.subject,
        marks: m.marks,
        totalMarks: m.totalMarks,
        grade: m.grade,
        examType: m.examType,
      })),
    }),
    [schoolBrand, schoolName, studentName, studentInfo, stats, filteredMarks]
  );

  const handleDownloadReport = async () => {
    setGeneratingPdf(true);
    try {
      const examLabel = examTypeFilter === "ALL" ? "All_Exams" : examTypeFilter.replace(/\s+/g, "_");
      await downloadParentPortalPdf({
        ref: reportRef,
        filename: `Marks_Report_${studentName.replace(/\s+/g, "_")}_${examLabel}.pdf`,
        beforeCapture: (brand) => {
          flushSync(() => {
            setPdfReportData({
              ...reportData,
              schoolName: brand.name,
              schoolLogo: brand.logo,
              schoolAddress: brand.address,
            });
          });
        },
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to download report.");
    } finally {
      setGeneratingPdf(false);
    }
  };

  const header = (
    <DiaryHeader
      eyebrow={t("common.yourChild")}
      title={t("nav.marks")}
      description={`${studentInfo?.name || t("common.yourChild")}${
        studentInfo?.class ? ` · ${t("common.class", { c: `${studentInfo.class}${studentInfo.section ? `-${studentInfo.section}` : ""}` })}` : ""
      }`}
      actions={
        marks.length > 0 ? (
          <button type="button" onClick={handleDownloadReport} disabled={generatingPdf} className={btnClass("secondary")}>
            {generatingPdf ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            {t("common.downloadReport")}
          </button>
        ) : null
      }
    />
  );

  if (loading) {
    return (
      <DiaryPage>
        {header}
        <ParentTimellyLoader preset="marks" className="w-full" />
      </DiaryPage>
    );
  }

  if (marks.length === 0) {
    return (
      <DiaryPage>
        {header}
        <Sheet>
          <EmptyState icon={GraduationCap} title={t("mk.emptyTitle")} description={t("mk.emptyDesc")} />
        </Sheet>
      </DiaryPage>
    );
  }

  return (
    <DiaryPage>
      {header}

      {examTypeOptions.length > 2 && (
        <div className="-mx-3 overflow-x-auto px-3 no-scrollbar sm:mx-0 sm:px-0">
          <Segmented
            value={examTypeFilter}
            onChange={setExamTypeFilter}
            options={examTypeOptions.map((o) => ({ value: o, label: o === "ALL" ? t("common.allExams") : o }))}
          />
        </div>
      )}

      {/* Top of the report card: the grade, ringed in pen, and the figures behind it. */}
      <section className="grid overflow-hidden rounded-2xl border border-line bg-elev-1 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex items-center gap-5 border-b border-line p-5 sm:p-8 md:border-b-0 md:border-r">
          <GradeCircle grade={stats.overallGrade} />
          <div className="min-w-0">
            <p className="text-[13px] text-fg-subtle">{t("mk.kpi.grade")}</p>
            <p className="font-display text-[24px] font-medium leading-tight tracking-tight text-fg">{t(stats.gradeLabel)}</p>
            <p className="mt-1 text-xs text-fg-subtle">{examTypeFilter === "ALL" ? t("mk.kpi.acrossAll") : examTypeFilter}</p>
          </div>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-line">
          {[
            { label: t("mk.kpi.overall"), value: `${stats.overallScore}%`, hint: null },
            { label: t("mk.kpi.obtained"), value: formatMarks(stats.totalMarks), hint: t("mk.kpi.outOf", { n: formatMarks(stats.totalMaxMarks) }) },
            {
              label: t("mk.kpi.subjects"),
              value: String(subjectRows.length),
              hint: best ? <span className="capitalize">{t("mk.kpi.best", { s: best.subject.toLowerCase() })}</span> : null,
            },
          ].map((c) => (
            <div key={c.label} className="flex min-w-0 flex-col justify-center p-4 sm:p-6">
              <dt className="truncate text-[13px] text-fg-subtle">{c.label}</dt>
              <dd className="mt-2 truncate font-display text-[26px] font-medium leading-none tracking-tight text-fg tabular-nums sm:text-[34px]">
                {c.value}
              </dd>
              {c.hint && <dd className="mt-2 truncate text-xs text-fg-subtle">{c.hint}</dd>}
            </div>
          ))}
        </dl>
      </section>

      <Sheet title={t("mk.subjects")} description={examTypeFilter === "ALL" ? t("mk.subjectsDescAll") : examTypeFilter} bodyClassName="">
        <ul className="diary-margin divide-y divide-line-subtle">
          {subjectRows.map((r) => (
            <li
              key={r.subject}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3.5 pl-8 pr-4 sm:grid-cols-[minmax(7rem,14rem)_minmax(0,1fr)_auto] sm:pl-10 sm:pr-6"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium capitalize text-fg">{r.subject.toLowerCase()}</p>
                <p className="font-mono text-[11px] tabular-nums text-fg-subtle">
                  {formatMarks(r.marks)}/{formatMarks(r.total)}
                </p>
              </div>
              <div className="flex items-baseline justify-end gap-3 sm:order-last sm:w-28">
                <span className="text-[13px] tabular-nums text-fg-muted">{r.pct}%</span>
                <span
                  className={`w-9 text-right font-display text-[22px] font-medium leading-none ${
                    r.pct < 40 ? "text-danger" : "text-fg"
                  }`}
                >
                  {r.grade}
                </span>
              </div>
              <Meter pct={r.pct} tone={r.pct < 35 ? "danger" : "primary"} className="col-span-2 sm:col-span-1" />
            </li>
          ))}
        </ul>
      </Sheet>

      {examTypeFilter === "ALL" && examColumns.length > 1 && (
        <Sheet title={t("mk.examByExam")} description={t("mk.examByExamDesc")} bodyClassName="">
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-sm" style={{ minWidth: 160 + examColumns.length * 110 }}>
              <thead>
                <tr className="bg-well text-xs font-medium text-fg-subtle">
                  <th className="sticky left-0 z-10 border-b border-line bg-well px-4 py-2.5 text-left sm:px-6">{t("mk.subject")}</th>
                  {examColumns.map((e) => (
                    <th key={e} className="border-b border-line px-3 py-2.5 text-right">{e}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {subjectRows.map((r) => (
                  <tr key={r.subject}>
                    <td className="sticky left-0 z-10 border-b border-line-subtle bg-elev-1 px-4 py-2.5 font-medium capitalize text-fg sm:px-6">{r.subject.toLowerCase()}</td>
                    {examColumns.map((e) => {
                      const cell = examGrid.get(r.subject)?.get(e);
                      return (
                        <td key={e} className="border-b border-line-subtle px-3 py-2.5 text-right tabular-nums">
                          {cell ? (
                            <>
                              <span className="font-medium text-fg">{formatMarks(cell.marks)}</span>
                              <span className="text-fg-subtle">/{formatMarks(cell.total)}</span>
                            </>
                          ) : (
                            <span className="text-fg-faint">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Sheet>
      )}

      <MarksReportTemplate ref={reportRef} data={pdfReportData ?? reportData} />
    </DiaryPage>
  );
}
