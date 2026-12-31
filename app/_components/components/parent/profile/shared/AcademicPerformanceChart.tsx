"use client";

import { SelectInput } from "../../../common/ui";
import { Meter, Sheet } from "../../kit/diary";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

/**
 * Per-subject score (%) set out like a page of the report card: one ruled line per subject, best
 * first, with the child's own average as the footing.
 */
export function AcademicPerformanceChart({
  filteredPerformance,
  examTypeOptions,
  examTypeFilter,
  onExamTypeFilterChange,
}: {
  filteredPerformance: Array<{ subject: string; score: number }>;
  examTypeOptions: string[];
  examTypeFilter: string;
  onExamTypeFilterChange: (v: string) => void;
}) {
  const { t } = useParentT();
  const rows = [...filteredPerformance].sort((a, b) => b.score - a.score);
  const avg = rows.length > 0 ? Math.round(rows.reduce((a, x) => a + x.score, 0) / rows.length) : 0;

  return (
    <Sheet
      title={t("profile.perf.title")}
      description={t("profile.perf.desc")}
      bodyClassName=""
      actions={
        examTypeOptions.length > 1 ? (
          <SelectInput
            value={examTypeFilter}
            onChange={(e) => onExamTypeFilterChange(e.target.value)}
            aria-label={t("profile.perf.exam")}
            className="h-9 min-w-[10rem] text-[13px]"
          >
            {examTypeOptions.map((o) => (
              <option key={o} value={o}>
                {o === "ALL" ? t("common.allExams") : o}
              </option>
            ))}
          </SelectInput>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <p className="px-6 py-10 text-center text-sm text-fg-subtle">{t("home.kpi.noMarks")}</p>
      ) : (
        <div className="diary-margin">
          <ul className="divide-y divide-line-subtle">
            {rows.map((r) => (
              <li
                key={r.subject}
                className="grid grid-cols-[minmax(0,1fr)_3rem] items-center gap-x-4 gap-y-2 py-3 pl-8 pr-4 sm:grid-cols-[minmax(7rem,14rem)_minmax(0,1fr)_3.5rem] sm:pl-10 sm:pr-6"
              >
                <span className="truncate text-sm font-medium capitalize text-fg">{r.subject.toLowerCase()}</span>
                <span className="text-right font-display text-[19px] font-medium leading-none text-fg tabular-nums sm:order-last">
                  {r.score}
                  <span className="text-[13px] text-fg-subtle">%</span>
                </span>
                <Meter pct={r.score} tone={r.score < 35 ? "danger" : "primary"} className="col-span-2 sm:col-span-1" />
              </li>
            ))}
          </ul>
          {rows.length > 1 && (
            <p className="flex items-center justify-between border-t border-line bg-well py-3 pl-8 pr-4 text-sm sm:pl-10 sm:pr-6">
              <span className="text-fg-muted">{t("profile.perf.average", { pct: avg })}</span>
              <span className="text-xs text-fg-subtle">{t("profile.kpi.acrossSubjects", { n: rows.length })}</span>
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
