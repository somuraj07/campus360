"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import { Alert, Panel, btnClass, fieldClass, fieldLabelClass } from "../../common/ui";
import { normalizeExamTypes } from "@/lib/exams/examTypes";
import { downloadClassReportCardsTwoUpPdf } from "@/lib/exams/classReportCardsTwoUpPdf";
import { fetchClassListLite, fetchClassStudents } from "@/lib/api/classList";
import { fetchExamTypes } from "@/lib/api/examTypes";
import { fetchExamSubjects } from "@/lib/api/examSubjects";
import { fetchMarksReportCard } from "@/lib/api/marks";

type ClassOption = {
  id: string;
  name: string;
  section: string | null;
  label: string;
};

type ReportPayload = {
  student: {
    name: string;
    class: string;
    admissionNumber: string;
    rollNo: string | null;
  };
  school: { name: string; address: string; logoUrl: string | null };
  marks: Array<{
    subject: string;
    marks: number;
    totalMarks: number;
    grade: string;
    examType: string | null;
  }>;
  summary: {
    totalObtained: number;
    totalMax: number;
    overallPercentage: number;
    overallGrade: string;
  };
};

export default function DownloadClassPdf() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [classId, setClassId] = useState("");
  const [examTypeOptions, setExamTypeOptions] = useState<string[]>([
    "ALL",
    "TERM 1",
    "TERM 2",
    "FINAL",
  ]);
  const [subjectOptions, setSubjectOptions] = useState<string[]>([]);
  const [examType, setExamType] = useState("ALL");
  const [subject, setSubject] = useState("ALL");
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      setClassesLoading(true);
      try {
        const [classResult, examResult, subResult] = await Promise.all([
          fetchClassListLite({ all: true }),
          fetchExamTypes(),
          fetchExamSubjects(),
        ]);
        if (classResult.ok) {
          const list = Array.isArray(classResult.data.classes) ? classResult.data.classes : [];
          const mapped: ClassOption[] = list.map((c) => ({
            id: c.id,
            name: c.name || "",
            section: c.section ?? null,
            label: c.section ? `${c.name} - ${c.section}` : c.name || c.id,
          }));
          setClasses(mapped);
          if (mapped.length > 0) setClassId(mapped[0].id);
        }
        if (examResult.ok) {
          const names = normalizeExamTypes(examResult.data.examTypes).map((t) => t.name);
          if (names.length) setExamTypeOptions(["ALL", ...names]);
        }
        if (subResult.ok) {
          const names: string[] = Array.isArray(subResult.data.subjects) ? subResult.data.subjects : [];
          setSubjectOptions(names);
        }
      } finally {
        setClassesLoading(false);
      }
    })();
  }, []);

  const fetchReport = useCallback(
    async (studentId: string, clsId: string): Promise<ReportPayload | null> => {
      const { ok, data } = await fetchMarksReportCard({
        studentId,
        classId: clsId,
        examType: examType && examType !== "ALL" ? examType : undefined,
      });
      if (!ok) return null;
      return data;
    },
    [examType]
  );

  const handleDownload = async () => {
    if (!classId) {
      setError("Select a class");
      return;
    }
    setError("");
    setDownloading(true);
    setProgress("Loading students...");
    try {
      const { data: stuData } = await fetchClassStudents(classId);
      const students: Array<{
        id: string;
        rollNo?: string | null;
        user?: { name?: string | null };
      }> = Array.isArray(stuData.students) ? stuData.students : [];

      if (students.length === 0) {
        throw new Error("No students found in this class");
      }

      const cards = [];
      let schoolName = "School";
      let schoolAddress = "";
      let schoolLogoUrl: string | null = null;

      for (let i = 0; i < students.length; i++) {
        const s = students[i];
        setProgress(`Report ${i + 1} / ${students.length}: ${s.user?.name || "Student"}`);
        const report = await fetchReport(s.id, classId);
        if (!report) continue;

        schoolName = report.school.name || schoolName;
        schoolAddress = report.school.address || schoolAddress;
        if (report.school.logoUrl) schoolLogoUrl = report.school.logoUrl;

        let marks = report.marks || [];
        if (subject && subject !== "ALL") {
          const key = subject.trim().toUpperCase();
          marks = marks.filter(
            (m) => m.subject.trim().toUpperCase() === key
          );
        }
        if (marks.length === 0) continue;

        const totalObtained = marks.reduce((a, m) => a + (m.grade === "AB" ? 0 : m.marks), 0);
        const totalMax = marks.reduce((a, m) => a + m.totalMarks, 0);
        const pct = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;
        const grade =
          marks.every((m) => m.grade === "AB")
            ? "AB"
            : pct >= 90
              ? "A+"
              : pct >= 80
                ? "A"
                : pct >= 70
                  ? "B+"
                  : pct >= 60
                    ? "B"
                    : pct >= 50
                      ? "C"
                      : pct >= 35
                        ? "D"
                        : "F";

        cards.push({
          studentName: report.student.name,
          studentClass: report.student.class,
          admissionNumber: report.student.admissionNumber,
          rollNo: report.student.rollNo ?? s.rollNo,
          overallScore: Number(pct.toFixed(1)),
          overallGrade: grade,
          totalMarks: totalObtained,
          totalMaxMarks: totalMax,
          marks: marks.map((m) => ({
            subject: m.subject,
            marks: m.marks,
            totalMarks: m.totalMarks,
            grade: m.grade,
            examType: m.examType,
          })),
        });
      }

      if (cards.length === 0) {
        throw new Error("No marks found for the selected filters");
      }

      setProgress("Building PDF...");
      const cls = classes.find((c) => c.id === classId);
      await downloadClassReportCardsTwoUpPdf({
        schoolName,
        schoolAddress,
        schoolLogoUrl,
        examTypeLabel: examType === "ALL" ? "All Exams" : examType,
        subjectLabel: subject === "ALL" ? "All Subjects" : subject,
        students: cards,
        fileName: `Class_Reports_${(cls?.label || "Class").replace(/\s+/g, "_")}_${examType.replace(/\s+/g, "_")}.pdf`,
      });
      setProgress("Done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to download class PDF");
    } finally {
      setDownloading(false);
      setTimeout(() => setProgress(""), 1500);
    }
  };

  return (
    <Panel title="Print a whole class" description="Report cards for every student, two per A4 page" icon={Printer}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto] sm:items-end">
        <div>
          <label className={fieldLabelClass}>
            Class
          </label>
          <select
            value={classId}
            disabled={classesLoading || downloading}
            onChange={(e) => setClassId(e.target.value)}
            className={fieldClass}
          >
            {classes.length === 0 ? (
              <option value="">No classes</option>
            ) : (
              classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))
            )}
          </select>
        </div>
        <div>
          <label className={fieldLabelClass}>
            Exam type
          </label>
          <select
            value={examType}
            disabled={downloading}
            onChange={(e) => setExamType(e.target.value)}
            className={fieldClass}
          >
            {examTypeOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={fieldLabelClass}>
            Subject
          </label>
          <select
            value={subject}
            disabled={downloading}
            onChange={(e) => setSubject(e.target.value)}
            className={fieldClass}
          >
            <option value="ALL">All subjects</option>
            {subjectOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={downloading || !classId}
          onClick={handleDownload}
          className={`${btnClass("primary")} h-11`}
        >
          {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
          {downloading ? "Generating…" : "Download PDF"}
        </button>
      </div>

      {error ? (
        <div className="mt-3">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}
      {progress ? <p className="mt-3 text-xs text-fg-subtle">{progress}</p> : null}
    </Panel>
  );
}
