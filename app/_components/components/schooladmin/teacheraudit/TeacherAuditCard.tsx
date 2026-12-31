"use client";

import { ChevronDown, Save, ThumbsDown, ThumbsUp } from "lucide-react";
import { InitialsAvatar, btnClass, fieldClass, fieldLabelClass } from "../../common/ui";
import type { TeacherRow, AuditRecord } from "./types";
import PerformanceHistory from "./PerformanceHistory";

const CATEGORY_MAP: Record<string, string> = {
  "Teaching Method": "TEACHING_METHOD",
  "Punctuality": "PUNCTUALITY",
  "Student Engagement": "STUDENT_ENGAGEMENT",
  "Innovation": "INNOVATION",
  "Extra Curricular": "EXTRA_CURRICULAR",
  "Results": "RESULTS",
};

const CATEGORY_LABEL_FROM_ENUM = (value: string) =>
  Object.keys(CATEGORY_MAP).find((k) => CATEGORY_MAP[k] === value) ?? value;

interface TeacherAuditCardProps {
  teacher: TeacherRow;
  isAddFormOpen: boolean;
  addFormMode: "good" | "bad";
  records: AuditRecord[];
  isHistoryOpen: boolean;
  category: string;
  customCategory: string;
  description: string;
  scoreImpact: number;
  saving: boolean;
  onCategoryChange: (v: string) => void;
  onCustomCategoryChange: (v: string) => void;
  onDescriptionChange: (v: string) => void;
  onScoreImpactChange: (v: number) => void;
  onOpenAddGood: () => void;
  onOpenAddBad: () => void;
  onToggleHistory: () => void;
  onSaveRecord: () => void;
  onCloseAddForm: () => void;
}

export default function TeacherAuditCard({
  teacher,
  isAddFormOpen,
  addFormMode,
  records,
  isHistoryOpen,
  category,
  customCategory,
  description,
  scoreImpact,
  saving,
  onCategoryChange,
  onCustomCategoryChange,
  onDescriptionChange,
  onScoreImpactChange,
  onOpenAddGood,
  onOpenAddBad,
  onToggleHistory,
  onSaveRecord,
  onCloseAddForm,
}: TeacherAuditCardProps) {
  const score = Math.max(0, Math.min(100, teacher.performanceScore));
  const good = addFormMode === "good";
  const isScoreMaxed = (good && score >= 100) || (!good && score <= 0);
  const isFormReady = Boolean(category || customCategory.trim().length > 0);
  const impact = Math.abs(scoreImpact);
  const projected = Math.max(0, Math.min(100, score + (good ? impact : -impact)));

  const scoreTone =
    score >= 90
      ? { text: "text-emerald-700 dark:text-emerald-400", bar: "bg-emerald-500" }
      : score < 50
        ? { text: "text-amber-700 dark:text-amber-400", bar: "bg-amber-500" }
        : { text: "text-fg", bar: "bg-primary" };

  return (
    <li className={isAddFormOpen || isHistoryOpen ? "bg-elev-2/40" : undefined}>
      <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <InitialsAvatar name={teacher.name || "?"} src={teacher.photoUrl} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-fg">{teacher.name ?? "—"}</p>
            <p className="truncate text-xs text-fg-subtle">
              {teacher.subject || "No subject"}
              {teacher.teacherId ? <span className="font-mono"> · {teacher.teacherId}</span> : null}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 lg:w-56" title={`Performance score ${score}/100`}>
          <span className={`w-9 text-right text-lg font-semibold tabular-nums ${scoreTone.text}`}>{score}</span>
          <div className="flex-1">
            <span className="block h-1.5 overflow-hidden rounded-full bg-elev-3">
              <span className={`block h-full rounded-full transition-all duration-500 ${scoreTone.bar}`} style={{ width: `${score}%` }} />
            </span>
            <span className="mt-1 block text-[11px] text-fg-subtle">
              {teacher.recordCount} record{teacher.recordCount === 1 ? "" : "s"}
            </span>
          </div>
        </div>

        <div className="flex gap-1.5 lg:justify-end">
          <button
            type="button"
            onClick={onOpenAddGood}
            aria-pressed={isAddFormOpen && good}
            className={`${btnClass(isAddFormOpen && good ? "primary" : "secondary", "sm")} flex-1 lg:flex-none`}
          >
            <ThumbsUp size={14} />
            Good
          </button>
          <button
            type="button"
            onClick={onOpenAddBad}
            aria-pressed={isAddFormOpen && !good}
            className={`${btnClass(isAddFormOpen && !good ? "danger" : "secondary", "sm")} flex-1 lg:flex-none`}
          >
            <ThumbsDown size={14} />
            Concern
          </button>
          <button
            type="button"
            onClick={onToggleHistory}
            aria-expanded={isHistoryOpen}
            className={`${btnClass("ghost", "sm")} flex-1 lg:flex-none`}
          >
            History
            <ChevronDown size={14} className={`transition-transform ${isHistoryOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {isAddFormOpen && (
        <form
          className="mx-5 mb-4 space-y-4 rounded-xl border border-line bg-surface p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (isFormReady && !saving) onSaveRecord();
          }}
        >
          <p className={`flex items-center gap-2 text-sm font-semibold ${good ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
            {good ? <ThumbsUp size={15} /> : <ThumbsDown size={15} />}
            {good ? "Recognise" : "Record a concern for"} {teacher.name?.split(" ")[0] ?? "this teacher"}
          </p>

          <div>
            <span className={fieldLabelClass}>Category</span>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => {
                const enumValue = CATEGORY_MAP[c];
                const isSelected = category === enumValue;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      onCategoryChange(enumValue);
                      onCustomCategoryChange("");
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? good
                          ? "border-primary bg-primary text-on-primary"
                          : "border-red-600 bg-red-600 text-white"
                        : "border-line-strong text-fg-muted hover:bg-elev-2 hover:text-fg"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={fieldLabelClass}>Or a custom category</span>
              <input
                value={customCategory || CATEGORY_LABEL_FROM_ENUM(category)}
                onChange={(e) => {
                  onCustomCategoryChange(e.target.value);
                  onCategoryChange("");
                }}
                placeholder="e.g. Parent feedback"
                className={fieldClass}
              />
            </label>
            <label className="block">
              <span className={fieldLabelClass}>
                Details <span className="font-normal text-fg-subtle">(optional)</span>
              </span>
              <input value={description} onChange={(e) => onDescriptionChange(e.target.value)} placeholder="What happened?" className={fieldClass} />
            </label>
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className="text-[13px] font-medium text-fg">Score impact</span>
              <span className="text-xs text-fg-subtle tabular-nums">
                <span className={`text-sm font-semibold ${good ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
                  {good ? "+" : "−"}
                  {impact}
                </span>{" "}
                · {score} → {projected}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={5}
              disabled={isScoreMaxed}
              value={impact}
              onChange={(e) => onScoreImpactChange(good ? Number(e.target.value) : -Number(e.target.value))}
              aria-label="Score impact"
              className={`w-full ${good ? "accent-primary" : "accent-red-600"}`}
            />
            {isScoreMaxed ? (
              <p className="mt-1 text-xs text-fg-subtle">Score is already at {good ? "100" : "0"} — this record won&apos;t change it.</p>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <button type="button" onClick={onCloseAddForm} className={btnClass("ghost")}>
              Cancel
            </button>
            <button type="submit" disabled={saving || !isFormReady} className={btnClass(good ? "primary" : "danger")}>
              <Save size={16} />
              {saving ? "Saving…" : "Save record"}
            </button>
          </div>
        </form>
      )}

      {isHistoryOpen && (
        <div className="px-5 pb-4">
          <PerformanceHistory records={records} />
        </div>
      )}
    </li>
  );
}

const categories = Object.keys(CATEGORY_MAP);
