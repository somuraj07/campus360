import type { AnalysisResponse } from "./types";

/** The analysis year runs 1 April → 31 March (lib/school/buildSchoolAnalysis.ts yearBounds). */
const ACADEMIC_MONTH_ORDER = [3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2];
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type AnalysisOverview = {
  selectedYear: number;
  feesCollected: number;
  totalEnrollment: number;
  avgExamScore: number | null;
  subjectCount: number;
  attendance: { students: number | null; teachers: number | null };
  /** April → March, labelled "Apr 26" … "Mar 27". */
  monthlyFees: { key: string; label: string; amount: number }[];
  subjects: { subject: string; percentage: number }[];
  /** Teachers ranked by their students' average exam score (%). */
  teachers: { id: string; name: string; subject: string; studentAverage: number }[];
};

export function buildAnalysisOverview(data: AnalysisResponse, fallbackYear: number): AnalysisOverview {
  const year = data.selectedYear ?? fallbackYear;
  const stats = data.stats ?? { feesCollected: 0, totalEnrollment: 0, avgTeacherRating: 0, avgExamScore: 0 };
  const byName = new Map((data.charts?.monthlyFeesCollection ?? []).map((m) => [m.month, m.amount]));
  const monthlyFees = ACADEMIC_MONTH_ORDER.map((m) => {
    const y = m >= 3 ? year : year + 1;
    return { key: `${y}-${m}`, label: `${MONTH_NAMES[m]} ${String(y).slice(2)}`, amount: byName.get(MONTH_NAMES[m]) ?? 0 };
  });
  const subjects = data.charts?.subjectPerformance ?? [];
  const att = data.charts?.attendance;
  const hasMarks = subjects.length > 0;
  return {
    selectedYear: year,
    feesCollected: stats.feesCollected,
    totalEnrollment: stats.totalEnrollment,
    avgExamScore: hasMarks ? stats.avgExamScore : null,
    subjectCount: subjects.length,
    // The API reports 0 when nothing was marked; show that as "no data" rather than a fake 0%.
    attendance: { students: att && att.students > 0 ? att.students : null, teachers: att && att.teachers > 0 ? att.teachers : null },
    monthlyFees,
    subjects,
    // `rating` is the students' average exam % ÷ 20 (a 0–5 scale); show the percentage, which needs no explaining.
    teachers: (data.topTeachers ?? []).map((t) => ({ id: t.id, name: t.name, subject: t.subject, studentAverage: Math.round(t.rating * 20) })),
  };
}
