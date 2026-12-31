"use client";

import { Layers, ListPlus, Plus, SlidersHorizontal } from "lucide-react";
import { Alert, btnClass } from "../../../common/ui";
import { ModifyFeeModal, type FeeModifyResult } from "./ModifyFeeModal";
import { AddExtraFeeModal } from "./AddExtraFeeModal";
import { AssignFeeHeadsCatalogModal } from "./AssignFeeHeadsCatalogModal";
import { EditExtraFeeModal } from "./EditExtraFeeModal";
import {
  mergeDiscountApprovals,
  type FeesBreakdownProps as Props,
} from "./shared";
import { FeeReceiptPrintLayout } from "./shared";
import { FeeSummaryCards } from "./shared";
import { FeeHeadCardsGrid } from "./shared";
import { FeePaymentProgressSection } from "./shared";
import { EditBaseFeeHeadDialog } from "./shared";
import { RecordHeadPaymentDialog } from "./shared";
import { useFeesBreakdownState } from "./shared";

export const FeesBreakdown = (props: Props) => {
  const {
    studentId,
    classId = null,
    totalFee,
    discountPercent,
    studentName,
    admissionNumber,
    classDisplayName,
    schoolName,
    payments = [],
    discountFeeHeadKey,
    discountFeeHeadLabel,
    discountRemarks,
    discountFixedAmount,
    onFeeModified,
    residencyType,
    classSection = null,
    feesRecordingDisabled = false,
  } = props;

  const {
    receiptRef,
    showModifyFee,
    setShowModifyFee,
    modifyFeeOpening,
    showAddExtraFee,
    setShowAddExtraFee,
    showAssignFeeHeadsCatalog,
    setShowAssignFeeHeadsCatalog,
    editExtra,
    setEditExtra,
    headsLoading,
    deletingExtraId,
    baseHeadBusyKey,
    editBaseHead,
    setEditBaseHead,
    editBaseError,
    baseStructureMutating,
    feeHeadOptionsForDiscount,
    headCards,
    payingHead,
    setPayingHead,
    paymentForm,
    setPaymentForm,
    paymentSaving,
    paymentError,
    approvalState,
    setApprovalState,
    feeBreakdown,
    paymentProgressRows,
    breakdownNetTotal,
    displayPreDiscountTotal,
    displayTotalAmount,
    discountAmount,
    raisedDiscountAmount,
    approvalUi,
    displayAmountPaid,
    displayRemainingAmount,
    paidPercentage,
    cardTotalAmount,
    cardAmountPaid,
    cardRemainingAmount,
    cardPaidPercentage,
    residencyAdjustmentNote,
    previousYearRemainingAmount,
    openModifyFeeModal,
    openHeadPaymentModal,
    editExtraFeeHead,
    deleteExtraFeeHead,
    editBaseFeeHead,
    deleteBaseFeeHead,
    handleSaveEditBaseHead,
    submitHeadPayment,
  } = useFeesBreakdownState(props);

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-elev-1">
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Layers size={16} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-fg">Fee breakdown</h2>
            <p className="mt-0.5 text-xs text-fg-subtle">Fee heads, discounts and dues for the current academic year</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => !feesRecordingDisabled && setShowAssignFeeHeadsCatalog(true)}
            disabled={feesRecordingDisabled}
            className={btnClass("secondary", "sm")}
          >
            <ListPlus size={14} />
            Assign from catalog
          </button>
          <button
            type="button"
            onClick={() => !feesRecordingDisabled && setShowAddExtraFee(true)}
            disabled={feesRecordingDisabled}
            className={btnClass("secondary", "sm")}
          >
            <Plus size={14} />
            Add extra fee
          </button>
          <button
            type="button"
            onClick={() => void openModifyFeeModal()}
            disabled={feesRecordingDisabled || modifyFeeOpening}
            className={btnClass("secondary", "sm")}
          >
            <SlidersHorizontal size={14} />
            {modifyFeeOpening ? "Refreshing…" : "Edit fee setup"}
          </button>
        </div>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
      {feesRecordingDisabled ? (
        <Alert tone="error">
          <span className="font-semibold">Inactive student.</span> You cannot record fees for this student.
        </Alert>
      ) : null}
      {residencyAdjustmentNote ? <Alert tone="info">{residencyAdjustmentNote}</Alert> : null}

      <FeeSummaryCards
        displayTotalAmount={cardTotalAmount}
        displayPreDiscountTotal={displayPreDiscountTotal}
        raisedDiscountAmount={raisedDiscountAmount}
        discountAmount={discountAmount}
        approvalUi={approvalUi}
        approvalState={approvalState}
        discountFeeHeadLabel={discountFeeHeadLabel}
        discountFeeHeadKey={discountFeeHeadKey}
        discountRemarks={discountRemarks}
        displayAmountPaid={cardAmountPaid}
        paidPercentage={cardPaidPercentage}
        displayRemainingAmount={cardRemainingAmount}
        previousYearRemainingAmount={previousYearRemainingAmount}
      />

      <FeeHeadCardsGrid
        headCards={headCards}
        headsLoading={headsLoading}
        classId={classId}
        deletingExtraId={deletingExtraId}
        baseHeadBusyKey={baseHeadBusyKey}
        baseStructureMutating={baseStructureMutating}
        feesRecordingDisabled={feesRecordingDisabled}
        onEditExtra={editExtraFeeHead}
        onDeleteExtra={deleteExtraFeeHead}
        onEditBase={editBaseFeeHead}
        onDeleteBase={deleteBaseFeeHead}
        onRecordPayment={openHeadPaymentModal}
      />

      {/* Payment Progress Bar */}
      <FeePaymentProgressSection
        paidPercentage={paidPercentage}
        headsLoading={headsLoading}
        paymentProgressRows={paymentProgressRows}
        feeBreakdown={feeBreakdown}
      />

      </div>

      {/* Hidden Receipt Section for PDF */}
      <FeeReceiptPrintLayout
        contentRef={receiptRef}
        schoolName={schoolName}
        studentName={studentName}
        admissionNumber={admissionNumber}
        classDisplayName={classDisplayName}
        totalFee={totalFee}
        amountPaid={displayAmountPaid}
        remainingAmount={displayRemainingAmount}
        paidPercentage={paidPercentage}
        payments={payments}
        feeBreakdown={feeBreakdown}
      />

      {showModifyFee && (
        <ModifyFeeModal
          studentId={studentId}
          currentTotalFee={breakdownNetTotal ?? displayTotalAmount}
          preDiscountTotal={displayPreDiscountTotal}
          currentDiscountPercent={discountPercent}
          feeHeadOptions={feeHeadOptionsForDiscount}
          initialDiscountFeeHeadKey={discountFeeHeadKey ?? null}
          initialDiscountFeeHeadLabel={discountFeeHeadLabel ?? null}
          initialDiscountRemarks={discountRemarks ?? null}
          initialDiscountFixedAmount={discountFixedAmount ?? null}
          onClose={() => setShowModifyFee(false)}
          onSuccess={(result?: FeeModifyResult) => {
            if (Array.isArray(result?.approvalRequests) && result.approvalRequests.length > 0) {
              setApprovalState((prev) => mergeDiscountApprovals(prev, result.approvalRequests ?? []));
            } else if (result?.approvalRequest) {
              setApprovalState((prev) =>
                mergeDiscountApprovals(prev, [
                  {
                  id: result.approvalRequest!.id,
                  status: result.approvalRequest!.status,
                  discountFixedAmount: result.approvalRequest!.discountFixedAmount ?? null,
                  discountFeeHeadLabel: result.approvalRequest!.discountFeeHeadLabel ?? null,
                  discountRemarks: result.approvalRequest!.discountRemarks ?? null,
                  createdAt: result.approvalRequest!.createdAt,
                  },
                ])
              );
            }
            setShowModifyFee(false);
            if (!result?.pendingApproval) {
              onFeeModified?.();
            }
          }}
        />
      )}

      {showAssignFeeHeadsCatalog && (
        <AssignFeeHeadsCatalogModal
          studentId={studentId}
          studentName={studentName ?? "Student"}
          classDisplayName={classDisplayName ?? "-"}
          classId={classId}
          classSection={classSection}
          residencyType={residencyType}
          onClose={() => setShowAssignFeeHeadsCatalog(false)}
          onSuccess={() => {
            setShowAssignFeeHeadsCatalog(false);
            onFeeModified?.();
          }}
        />
      )}

      {showAddExtraFee && (
        <AddExtraFeeModal
          studentId={studentId}
          onClose={() => setShowAddExtraFee(false)}
          onSuccess={() => {
            setShowAddExtraFee(false);
            onFeeModified?.();
          }}
        />
      )}

      <EditBaseFeeHeadDialog
        editBaseHead={editBaseHead}
        onEditBaseHeadChange={setEditBaseHead}
        editBaseError={editBaseError}
        baseStructureMutating={baseStructureMutating}
        onSubmit={handleSaveEditBaseHead}
        onCancel={() => setEditBaseHead(null)}
      />

      {editExtra && (
        <EditExtraFeeModal
          extraFeeId={editExtra.id}
          initialName={editExtra.name}
          initialAmount={editExtra.amount}
          initialSplitIntoTwoInstallments={editExtra.splitIntoTwoInstallments}
          onClose={() => setEditExtra(null)}
          onSuccess={() => {
            setEditExtra(null);
            onFeeModified?.();
          }}
        />
      )}

      <RecordHeadPaymentDialog
        payingHead={payingHead}
        paymentForm={paymentForm}
        onPaymentFormChange={setPaymentForm}
        paymentError={paymentError}
        paymentSaving={paymentSaving}
        onCancel={() => setPayingHead(null)}
        onSubmit={submitHeadPayment}
      />
    </section>
  );
};
