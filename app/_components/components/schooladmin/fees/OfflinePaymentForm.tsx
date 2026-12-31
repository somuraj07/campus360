"use client";
import SelectInput from "../../common/SelectInput";
import { ReceiptText } from "lucide-react";
import { Alert, FormStep, Panel, Segmented, btnClass, fieldClass, fieldLabelClass } from "../../common/ui";
import type { Class, ExtraFee, FeeStructure, Student } from "./types";
import { useOfflinePaymentFormState, type SelectedHead, OfflinePaymentFeeHeadsList } from "./shared/offline-payment";

interface OfflinePaymentFormProps {
  classes: Class[];
  structures: FeeStructure[];
  extraFees: ExtraFee[];
  students: Student[];
  onSuccess: () => void;
}

export default function OfflinePaymentForm({
  classes,
  structures,
  extraFees,
  students,
  onSuccess,
}: OfflinePaymentFormProps) {
  const {
    selectedClassId,
    setSelectedClassId,
    selectedSection,
    setSelectedSection,
    studentId,
    setStudentId,
    amount,
    setAmount,
    selectedHeads,
    setSelectedHeads,
    paymentMode,
    setPaymentMode,
    refNo,
    setRefNo,
    saving,
    breakdownLoading,
    breakdownError,
    remainingFee,
    handleSubmit,
    sectionOptions,
    filteredStudents,
    headOptions,
    toggleHead,
    dueByKey,
    numericAmount,
    preview,
    resetForm,
  } = useOfflinePaymentFormState({ structures, extraFees, students, onSuccess });

  const getHeadKey = (head: SelectedHead) =>
    head.headType === "BASE_COMPONENT" ? `BASE:${head.componentIndex}` : `EXTRA:${head.extraFeeId}`;

  const student = filteredStudents.find((st) => st.id === studentId) ?? null;
  const overMax = numericAmount > 0 && numericAmount > remainingFee + 0.01;
  const canSubmit = Boolean(studentId) && selectedHeads.length > 0 && numericAmount > 0 && !saving;
  const classOptions = [
    { label: "Select class", value: "" },
    ...classes.map((c) => ({ label: `${c.name}${c.section ? `-${c.section}` : ""}`, value: c.id })),
  ];

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <FormStep step={1} title="Student" description="Pick the class, then the student who paid">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SelectInput
              label="Class"
              value={selectedClassId}
              onChange={(v) => {
                setSelectedClassId(v);
                setSelectedSection("");
                setStudentId("");
                setSelectedHeads([]);
              }}
              options={classOptions}
            />
            <SelectInput
              label="Section"
              value={selectedSection}
              onChange={(v) => {
                setSelectedSection(v);
                setStudentId("");
                setSelectedHeads([]);
              }}
              disabled={!selectedClassId}
              options={[{ label: "All sections", value: "" }, ...sectionOptions.map((sec) => ({ label: sec, value: sec }))]}
            />
            <SelectInput
              label="Student"
              value={studentId}
              onChange={(v) => {
                setStudentId(v);
                setSelectedHeads([]);
              }}
              disabled={!selectedClassId}
              options={[
                { label: "Select student", value: "" },
                ...filteredStudents.map((st) => ({
                  label: `${st.user.name || st.admissionNumber} (${st.class?.section || "-"})`,
                  value: st.id,
                })),
              ]}
            />
          </div>
        </FormStep>

        <FormStep step={2} title="Fee heads" description="Tick the fees this payment should reduce">
          <OfflinePaymentFeeHeadsList
            headOptions={headOptions}
            selectedHeads={selectedHeads}
            dueByKey={dueByKey}
            studentId={studentId}
            getHeadKey={getHeadKey}
            onToggleHead={toggleHead}
          />
          {breakdownLoading ? (
            <p className="mt-3 text-xs text-fg-subtle">Loading due amounts…</p>
          ) : breakdownError ? (
            <div className="mt-3">
              <Alert tone="error">{breakdownError}</Alert>
            </div>
          ) : null}
        </FormStep>

        <FormStep step={3} title="Payment" description="Amount, how it was paid, and the reference">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={fieldLabelClass}>Amount (₹)</span>
              <input
                type="number"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${fieldClass} tabular-nums ${overMax ? "!border-amber-500" : ""}`}
                placeholder="0.00"
              />
              {overMax ? (
                <span className="mt-1.5 block text-xs text-amber-700 dark:text-amber-400">
                  More than due — max ₹{Math.round(remainingFee).toLocaleString("en-IN")}
                </span>
              ) : remainingFee > 0 && studentId ? (
                <span className="mt-1.5 block text-xs text-fg-subtle">
                  Due on selected heads: ₹{Math.round(remainingFee).toLocaleString("en-IN")}
                </span>
              ) : null}
            </label>
            <div>
              <span className={fieldLabelClass}>Mode</span>
              <Segmented
                value={paymentMode}
                onChange={setPaymentMode}
                options={["Cash", "Cheque", "UPI", "Bank"].map((m) => ({ value: m, label: m }))}
                className="w-full [&>button]:flex-1"
              />
            </div>
            <label className="block sm:col-span-2">
              <span className={fieldLabelClass}>
                Reference / UTR / cheque no. {paymentMode === "Cash" ? <span className="font-normal text-fg-subtle">(optional)</span> : null}
              </span>
              <input
                type="text"
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                className={fieldClass}
                placeholder="Enter reference / UTR / cheque number"
              />
            </label>
          </div>
        </FormStep>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-16">
        <Panel title="Summary" icon={ReceiptText}>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-fg-subtle">Student</dt>
              <dd className="truncate text-right font-medium text-fg">{student ? student.user.name || student.admissionNumber : "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-fg-subtle">Fee heads</dt>
              <dd className="text-right font-medium text-fg">{selectedHeads.length || "—"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-fg-subtle">Mode</dt>
              <dd className="text-right font-medium text-fg">{paymentMode}</dd>
            </div>
          </dl>

          {preview && preview.items.length > 0 ? (
            <ul className="mt-4 space-y-2 border-t border-line pt-4">
              {preview.items.map((it) => {
                const label = headOptions.find((h) => h.key === it.key)?.label ?? it.key;
                return (
                  <li key={it.key} className="flex items-start justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate text-fg-muted">{label}</span>
                    <span className="text-right">
                      <span className="block font-medium text-fg tabular-nums">−₹{Math.round(it.dec).toLocaleString("en-IN")}</span>
                      <span className="block text-[11px] text-fg-subtle tabular-nums">
                        due after ₹{Math.round(it.dueAfter).toLocaleString("en-IN")}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : null}

          <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
            <span className="text-sm text-fg-subtle">Amount</span>
            <span className="text-2xl font-semibold tracking-tight text-fg tabular-nums">
              ₹{numericAmount > 0 ? numericAmount.toLocaleString("en-IN") : "0"}
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <button type="button" onClick={handleSubmit} disabled={!canSubmit} className={`${btnClass("primary")} w-full`}>
              {saving ? "Saving…" : "Save & generate receipt"}
            </button>
            <button type="button" onClick={resetForm} disabled={saving} className={`${btnClass("ghost")} w-full`}>
              Clear form
            </button>
          </div>
        </Panel>
      </aside>
    </div>
  );
}
