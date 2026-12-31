"use client";

import { BedDouble, ChevronDown, UtensilsCrossed } from "lucide-react";
import type { Class, ExtraFee } from "./types";
import { classLabel, patchTargetId, scopeLabel, useHostelMessFeesState, SingleClassMessEditor, StatPill, DuplicateWarningBanner, HostelMessTableSection } from "./shared/hostel-mess";
import { Alert, Panel, btnClass, fieldClass, fieldLabelClass } from "../../common/ui";

const inputClass = fieldClass;

const labelClass = fieldLabelClass;

interface HostelMessFeesPanelProps {
  classes: Class[];
  extraFees: ExtraFee[];
  schoolResidencyHeadName: string;
  classHeadName: string;
  onSuccess: () => void;
}

export default function HostelMessFeesPanel(props: HostelMessFeesPanelProps) {
  const { classes, extraFees, schoolResidencyHeadName, classHeadName, onSuccess } = props;
  const {
    sortedClasses,
    duplicateIssues,
    duplicateRowCount,
    schoolHead,
    schoolAmount,
    setSchoolAmount,
    schoolSaving,
    saveSchoolHead,
    classAmounts,
    setClassAmounts,
    fillAllValue,
    setFillAllValue,
    classSearch,
    setClassSearch,
    tableSaving,
    tableProgress,
    cleanupBusy,
    showDuplicateList,
    setShowDuplicateList,
    classView,
    setClassView,
    applyFillAllToTable,
    runDuplicateCleanup,
    saveAllClassAmounts,
    filteredClasses,
    configuredCount,
    pendingChangeCount,
    classesWithDuplicate,
    schoolScopeMismatch,
    selectedClass,
    saveSingleClass,
    classViewSelectValue,
  } = useHostelMessFeesState({ classes, extraFees, schoolResidencyHeadName, classHeadName, onSuccess });

  return (
    <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Panel title={schoolResidencyHeadName} description="School-wide · hostellers only" icon={BedDouble}>
        {schoolScopeMismatch && (
          <div className="mb-4">
            <Alert tone="warning">Not limited to hostellers yet ({scopeLabel(schoolHead.lump?.residencyScope)}).</Alert>
          </div>
        )}
        <label className={labelClass} htmlFor="school-residency-fee-amount">
          Combined amount (₹)
        </label>
        <input
          id="school-residency-fee-amount"
          type="number"
          value={schoolAmount}
          onChange={(e) => setSchoolAmount(e.target.value)}
          className={`${inputClass} tabular-nums`}
          placeholder="e.g. 50000"
        />
        <button
          type="button"
          onClick={saveSchoolHead}
          disabled={schoolSaving}
          className={`${btnClass("primary")} mt-4 w-full`}
        >
          {schoolSaving ? "Saving…" : patchTargetId(schoolHead) ? "Update hostel fee" : "Save hostel fee"}
        </button>
      </Panel>

      <div className="min-w-0 overflow-hidden rounded-2xl border border-line bg-elev-1">
        <div className="border-b border-line px-5 py-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UtensilsCrossed size={16} />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-fg">{classHeadName} — by class</h2>
                <p className="mt-0.5 text-xs text-fg-subtle">Day scholars · combined total, split into 2 installments per class</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <StatPill label="Classes" value={String(sortedClasses.length)} />
              <StatPill label="Configured" value={`${configuredCount}`} />
              <StatPill
                label="To save"
                value={String(pendingChangeCount)}
                tone={pendingChangeCount > 0 ? "lime" : undefined}
              />
              <StatPill
                label="Duplicates"
                value={String(duplicateRowCount)}
                tone={duplicateRowCount > 0 ? "amber" : undefined}
              />
            </div>
          </div>

          <DuplicateWarningBanner
            duplicateRowCount={duplicateRowCount}
            duplicateIssues={duplicateIssues}
            showDuplicateList={showDuplicateList}
            setShowDuplicateList={setShowDuplicateList}
            runDuplicateCleanup={runDuplicateCleanup}
            cleanupBusy={cleanupBusy}
            tableSaving={tableSaving}
          />

          <div className="mt-4 max-w-md">
            <label className={labelClass} htmlFor="mess-class-view">
              Edit
            </label>
            <div className="relative">
              <select
                id="mess-class-view"
                value={classViewSelectValue}
                onChange={(e) => {
                  const v = e.target.value;
                  setClassView(v === "" ? "closed" : v);
                  if (v !== "all") setClassSearch("");
                }}
                disabled={tableSaving || sortedClasses.length === 0}
                className={`${inputClass} appearance-none pr-10 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <option value="">Choose a class…</option>
                <option value="all">All classes (table)</option>
                {sortedClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {classLabel(c)}
                    {classesWithDuplicate.has(c.id) ? " · duplicate" : ""}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
            </div>
            <p className="mt-1.5 text-xs text-fg-subtle">
              {classView === "closed"
                ? "Pick one class, or open the table to edit every class at once."
                : classView === "all"
                  ? "Editing all classes in the table below."
                  : `Editing ${selectedClass ? classLabel(selectedClass) : "class"}.`}
            </p>
          </div>
        </div>

        {classView !== "closed" && (
        <div className="space-y-4 border-t border-line px-5 py-4 sm:px-6">
          {classView === "all" && (
            <HostelMessTableSection
              classSearch={classSearch}
              setClassSearch={setClassSearch}
              fillAllValue={fillAllValue}
              setFillAllValue={setFillAllValue}
              applyFillAllToTable={applyFillAllToTable}
              tableSaving={tableSaving}
              sortedClasses={sortedClasses}
              filteredClasses={filteredClasses}
              classAmounts={classAmounts}
              setClassAmounts={setClassAmounts}
              classesWithDuplicate={classesWithDuplicate}
              extraFees={extraFees}
              classHeadName={classHeadName}
            />
          )}

          {selectedClass && classView !== "all" ? (
            <SingleClassMessEditor
              classRef={selectedClass}
              extraFees={extraFees}
              classHeadName={classHeadName}
              draft={classAmounts[selectedClass.id] ?? ""}
              hasDuplicate={classesWithDuplicate.has(selectedClass.id)}
              tableSaving={tableSaving}
              onDraftChange={(value) =>
                setClassAmounts((prev) => ({ ...prev, [selectedClass.id]: value }))
              }
              onSave={saveSingleClass}
            />
          ) : null}

          {tableProgress && (
            <p className="text-center text-xs text-fg-subtle">{tableProgress}</p>
          )}

          {classView === "all" && (
          <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-fg-subtle">
              Showing {filteredClasses.length} of {sortedClasses.length} classes · only changed rows
              are saved
            </p>
            <button type="button" onClick={saveAllClassAmounts} disabled={tableSaving} className={btnClass("primary")}>
              {
                tableSaving
                  ? "Saving…"
                  : pendingChangeCount > 0
                    ? `Save ${pendingChangeCount} class(es)`
                    : "Save all class mess fees"
              }
            </button>
          </div>
          )}
        </div>
        )}
      </div>
    </section>
  );
}
