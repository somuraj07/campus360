"use client";

import {
  Check,
  FileSpreadsheet,
  FileText,
  Loader2,
  X,
} from "lucide-react";
import { useDownloadReportsState } from "./shared/useDownloadReportsState";
import { FormStep, Segmented, btnClass } from "../../common/ui";
import { ClassSectionPicker } from "./shared/ClassSectionPicker";

export default function SchoolAdminDownloadReports() {
  const {
    classesLoading,
    selectMode,
    selectedKeys,
    setSelectedKeys,
    examTypeOptions,
    selectedExamTypes,
    chosenExamTypes,
    toggleExamType,
    subjectOptions,
    selectedSubjects,
    classSearch,
    setClassSearch,
    downloading,
    downloadType,
    progress,
    filteredOptions,
    toggleKey,
    selectAllVisible,
    changeMode,
    toggleSubject,
    selectAllSubjects,
    handleDownloadExcel,
    handleDownloadPdf,
    allVisibleSelected,
  } = useDownloadReportsState();

  const examSummary = chosenExamTypes().includes("ALL") ? "every exam type" : chosenExamTypes().join(", ");
  const canDownload = !downloading && selectedKeys.size > 0;

  return (
    <div className="space-y-5">
      <FormStep step={1} title="How to group" description="One sheet per class (sections combined), or one per section">
        <Segmented<"class" | "section">
          value={selectMode}
          onChange={changeMode}
          options={[
            { value: "class", label: "By class (10 A+B+C → one sheet)" },
            { value: "section", label: "By section (10-A, 10-B…)" },
          ]}
        />
      </FormStep>

      <FormStep step={2} title="Exams" description="Pick one or more — each exam type becomes its own sheet">
        <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
          {examTypeOptions.map((name) => {
            const on = name === "ALL" ? selectedExamTypes.has("ALL") : selectedExamTypes.has(name);
            return (
              <button key={name} type="button" aria-pressed={on} onClick={() => toggleExamType(name)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    on ? "border-primary bg-primary text-on-primary" : "border-line-strong text-fg-muted hover:bg-elev-2 hover:text-fg"
                  }`}>
                {on ? <Check size={12} strokeWidth={3} /> : null}
                {name === "ALL" ? "All exams" : name}
              </button>
            );
          })}
        </div>
      </FormStep>

      <FormStep step={3} title="Subjects" description="Optional — leave empty to include every subject">
        <div className="mb-2 flex justify-end">
          <button type="button" onClick={selectAllSubjects} className="text-xs font-medium text-primary hover:underline">
            {selectedSubjects.size === subjectOptions.length && subjectOptions.length > 0 ? "Clear subjects" : "Select all"}
          </button>
        </div>
        <div className="flex max-h-32 flex-wrap gap-2 overflow-y-auto">
          {subjectOptions.length === 0 ? (
            <span className="text-xs text-fg-subtle">No subjects configured</span>
          ) : (
            subjectOptions.map((sub) => {
              const on = selectedSubjects.has(sub);
              return (
                <button key={sub} type="button" aria-pressed={on} onClick={() => toggleSubject(sub)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    on ? "border-primary bg-primary text-on-primary" : "border-line-strong text-fg-muted hover:bg-elev-2 hover:text-fg"
                  }`}>
                  {on ? <Check size={12} strokeWidth={3} /> : null}
                  {sub}
                </button>
              );
            })
          )}
        </div>
      </FormStep>

      <FormStep step={4} title={selectMode === "class" ? "Classes" : "Sections"} description="Choose what to download">
        <ClassSectionPicker
          selectMode={selectMode}
          selectedKeys={selectedKeys}
          classSearch={classSearch}
          onClassSearchChange={setClassSearch}
          allVisibleSelected={allVisibleSelected}
          onSelectAllVisible={selectAllVisible}
          classesLoading={classesLoading}
          filteredOptions={filteredOptions}
          onToggleKey={toggleKey}
        />
      </FormStep>

      <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-2xl border border-line bg-surface px-5 py-4 shadow-pop sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 text-sm text-fg-muted">
          {selectedKeys.size === 0 ? (
            "Pick at least one class or section above."
          ) : (
            <>
              <span className="font-semibold text-fg">{selectedKeys.size}</span> {selectMode === "class" ? "class" : "section"}
              {selectedKeys.size === 1 ? "" : "es"} · {examSummary}
              {selectedSubjects.size > 0 ? ` · ${selectedSubjects.size} subject${selectedSubjects.size === 1 ? "" : "s"}` : " · all subjects"}
            </>
          )}
          {progress ? <span className="mt-0.5 block text-xs text-fg-subtle">{progress}</span> : null}
        </p>
        <div className="flex flex-wrap gap-2">
          {selectedKeys.size > 0 ? (
            <button type="button" onClick={() => setSelectedKeys(new Set())} className={btnClass("ghost")}>
              <X size={14} /> Clear
            </button>
          ) : null}
          <button type="button" disabled={!canDownload} onClick={() => void handleDownloadPdf()} className={btnClass("secondary")}>
            {downloading && downloadType === "pdf" ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
            {downloading && downloadType === "pdf" ? "Generating…" : "PDF"}
          </button>
          <button type="button" disabled={!canDownload} onClick={() => void handleDownloadExcel()} className={btnClass("primary")}>
            {downloading && downloadType === "excel" ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
            {downloading && downloadType === "excel" ? "Generating…" : "Excel"}
          </button>
        </div>
      </div>
    </div>
  );
}
