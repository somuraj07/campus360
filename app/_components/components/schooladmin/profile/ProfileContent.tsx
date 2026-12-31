"use client";

import { Suspense, useEffect, useState } from "react";
import { AcademicPerformance } from "./components/AcademicPerformance";
import { FeeTransactions } from "./components/FeeTransactions";
import { FeesBreakdown } from "./components/FeesBreakdown";
import { StudentProfileHeader } from "./components/StudentProfileHeader";
import { AttendanceTrends } from "./components/AttendanceTrends";
import { Certificates } from "./components/Certificates";
import { getFeeBreakdownCached } from "@/lib/fees/feeBreakdownClientCache";
import { FileSpreadsheet, UserSearch, Users, Wallet } from "lucide-react";
import BulkExtraFeeByTimellyModal from "./components/BulkExtraFeeByTimellyModal";
import { SaPage, SaPageHeader, Badge, Alert, LoadingBlock, EmptyState, btnClass } from "../../common/ui";
import Spinner from "../../common/Spinner";
import { StudentFeesPaymentModal } from "./shared";
import { StudentSearchFilterBar } from "./shared";
import { ProfileStatCards } from "./shared";
import { useStudentDetailsPageState } from "./shared";

/** Academic year runs June–May, e.g. "2026-2027" from June 2026. */
function academicYearLabel(now = new Date()): string {
  const start = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${start + 1}`;
}

function StudentDetailsPageContent() {
  const {
    students,
    selectedId,
    detail,
    feeBreakdown,
    feeBreakdownPending,
    transactionsReady,
    listLoading,
    searchQuery,
    setSearchQuery,
    filterClass,
    setFilterClass,
    filterSection,
    setFilterSection,
    filterStatus,
    setFilterStatus,
    classes,
    bulkExtraFeeOpen,
    setBulkExtraFeeOpen,
    feesModalOpen,
    setFeesModalOpen,
    autoPrintPaymentId,
    setAutoPrintPaymentId,
    sidebarAsideRef,
    showStickyStudentName,
    selectStudent,
    changeSelectedId,
    warmFeeBreakdown,
    refreshFeesForStudent,
    removePaymentForStudent,
    setReloadKey,
    studentSelectOptions,
    isSelectedInactive,
    pageStudentName,
    pageStudentMeta,
    classOptions,
    statusOptions,
    sectionOptions,
    handleSidebarSaved,
  } = useStudentDetailsPageState();

  const [tab, setTab] = useState<ProfileTab>("overview");
  // A fresh payment auto-prints its receipt from the Transactions tab — show it there.
  useEffect(() => {
    if (autoPrintPaymentId) setTab("transactions");
  }, [autoPrintPaymentId]);

  return (
    <SaPage>
      <SaPageHeader
        eyebrow="Students"
        title="Student Details"
        description="Search, view records, and manage fees."
        actions={
          <>
            <Badge tone="navy">Academic year {academicYearLabel()}</Badge>
            <button type="button" onClick={() => setBulkExtraFeeOpen(true)} className={btnClass("secondary")}>
              <FileSpreadsheet size={16} />
              Bulk extra fees (Excel)
            </button>
          </>
        }
      />
      <BulkExtraFeeByTimellyModal
        open={bulkExtraFeeOpen}
        onClose={() => setBulkExtraFeeOpen(false)}
        onApplied={() => setReloadKey((k) => k + 1)}
      />
      <StudentSearchFilterBar
        students={students}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectStudent={selectStudent}
        selectedId={selectedId}
        onSelectedIdChange={changeSelectedId}
        filterClass={filterClass}
        onFilterClassChange={setFilterClass}
        filterSection={filterSection}
        onFilterSectionChange={setFilterSection}
        filterStatus={filterStatus}
        onFilterStatusChange={setFilterStatus}
        statusOptions={statusOptions}
        classOptions={classOptions}
        sectionOptions={sectionOptions}
        studentSelectOptions={studentSelectOptions}
      />

      {listLoading && students.length === 0 && (
        <LoadingBlock label="Loading student list…" />
      )}

      {detail && (
        <div className="min-w-0 space-y-5">
          {isSelectedInactive ? (
            <Alert tone="error">
              <span className="font-semibold">Inactive student.</span> You cannot record new fees, mark attendance, or
              use the student portal until they are set back to Active. Existing payments and history are unchanged.
            </Alert>
          ) : null}

          <div ref={sidebarAsideRef as React.RefObject<HTMLDivElement>} className="relative z-10">
            <StudentProfileHeader
              studentId={detail.student.id}
              feesRecordingDisabled={isSelectedInactive}
              isInactive={isSelectedInactive}
              student={{
                name: detail.student.name,
                id: detail.student.admissionNumber,
                className: detail.student.class?.displayName ?? "-",
                rollNo: detail.student.rollNo,
                age: String(detail.student.age ?? "-"),
                dob: detail.student.dob || "",
                email: detail.student.email,
                phone: detail.student.phone,
                address: detail.student.address || "—",
                photoUrl: detail.student.photoUrl ?? undefined,
              }}
              fatherName={detail.student.fatherName}
              fatherPhone={detail.student.fatherPhone}
              motherName={detail.student.motherName}
              motherPhone={detail.student.motherPhone}
              classId={detail.student.class?.id ?? null}
              classes={classes.map((c) => ({
                id: c.id,
                label: `${c.name}${c.section ? ` - ${c.section}` : ""}`,
              }))}
              gender={detail.student.gender ?? ""}
              residencyType={detail.student.residencyType ?? "Day Scholar"}
              onSaved={handleSidebarSaved}
              onOpenFees={() => {
                if (isSelectedInactive) return;
                warmFeeBreakdown();
                setFeesModalOpen(true);
              }}
              onFeesHover={warmFeeBreakdown}
            />
          </div>

          {/* Sticky tab bar — carries the student's name once the header scrolls away */}
          <div className="sticky top-0 z-30 -mx-1 bg-canvas/95 px-1 backdrop-blur supports-[backdrop-filter]:bg-canvas/80">
            <div className="flex items-center justify-between gap-4 border-b border-line">
              <nav role="tablist" aria-label="Student sections" className="-mb-px flex min-w-0 gap-1 overflow-x-auto">
                {PROFILE_TABS.map((t) => {
                  const active = tab === t.value;
                  const count =
                    t.value === "transactions"
                      ? detail.payments.length
                      : t.value === "certificates"
                        ? detail.certificates.length
                        : null;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTab(t.value)}
                      className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition-colors ${
                        active
                          ? "border-primary text-fg"
                          : "border-transparent text-fg-subtle hover:border-line-strong hover:text-fg"
                      }`}
                    >
                      {t.label}
                      {count ? (
                        <span
                          className={`rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums ${
                            active ? "bg-primary/10 text-primary" : "bg-elev-2 text-fg-subtle"
                          }`}
                        >
                          {count}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
              {showStickyStudentName && pageStudentName ? (
                <div className="hidden min-w-0 text-right sm:block">
                  <p className="truncate text-sm font-semibold text-fg">{pageStudentName}</p>
                  {pageStudentMeta ? <p className="truncate text-xs text-fg-subtle">{pageStudentMeta}</p> : null}
                </div>
              ) : null}
            </div>
          </div>

          {/* All panels stay mounted so fee state, edits and receipt auto-print survive tab switches. */}
          <div role="tabpanel" hidden={tab !== "overview"} className="space-y-5">
            <ProfileStatCards detail={detail} feeBreakdown={feeBreakdown} />
            <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
              <AttendanceTrends data={detail.attendanceTrends} />
              <AcademicPerformance data={detail.academicPerformance} />
            </div>
          </div>

          <div role="tabpanel" hidden={tab !== "fees"}>
            {detail.fee ? (
              <FeesBreakdown
                key={`fees-${detail.student.id}`}
                studentId={detail.student.id}
                classId={detail.student.class?.id ?? null}
                feesRecordingDisabled={isSelectedInactive}
                totalFee={feeBreakdown?.totalAmount ?? detail.fee.totalFee}
                baseTotalFee={
                  feeBreakdown?.dueHeads?.length
                    ? Math.round(
                        feeBreakdown.dueHeads.reduce((s, h) => s + (Number(h.grossAmount) || 0), 0)
                      )
                    : detail.fee.baseTotalFee
                }
                discountPercent={detail.fee.discountPercent}
                amountPaid={feeBreakdown?.amountPaid ?? detail.fee.amountPaid}
                remainingFee={feeBreakdown?.remainingFee ?? detail.fee.remainingFee}
                payments={detail.payments}
                studentName={detail.student.name}
                admissionNumber={detail.student.admissionNumber}
                classDisplayName={detail.student.class?.displayName ?? "-"}
                classSection={detail.student.class?.section ?? null}
                schoolName={detail.student.schoolName}
                discountFeeHeadKey={detail.fee.discountFeeHeadKey}
                discountFeeHeadLabel={detail.fee.discountFeeHeadLabel}
                discountRemarks={detail.fee.discountRemarks}
                discountFixedAmount={detail.fee.discountFixedAmount}
                latestDiscountApproval={detail.fee.discountApprovals?.[0] ?? null}
                discountApprovals={detail.fee.discountApprovals ?? []}
                onFeeModified={(paymentResult) => {
                  if (paymentResult?.payment.id) setAutoPrintPaymentId(paymentResult.payment.id);
                  if (detail.student.id) void refreshFeesForStudent(detail.student.id, paymentResult);
                }}
                residencyType={detail.student.residencyType ?? null}
                initialFeeBreakdown={feeBreakdown}
                feeBreakdownPending={feeBreakdownPending}
              />
            ) : (
              <div className="rounded-2xl border border-line bg-elev-1">
                <EmptyState icon={Wallet} title="No fee structure" description="This student has no fee record for the current year yet." />
              </div>
            )}
          </div>

          <div role="tabpanel" hidden={tab !== "transactions"}>
            <FeeTransactions
              key={`txns-${detail.student.id}`}
              fee={detail.fee}
              feeBreakdown={feeBreakdown}
              payments={detail.payments}
              transactionsLoading={!transactionsReady}
              applicationFee={detail.student.applicationFee}
              admissionFee={detail.student.admissionFee}
              studentCreatedAt={detail.student.createdAt}
              studentName={detail.student.name}
              studentId={detail.student.id}
              admissionNumber={detail.student.admissionNumber}
              classDisplayName={detail.student.class?.displayName ?? "-"}
              residencyType={detail.student.residencyType ?? "Day Scholar"}
              parentName={detail.student.fatherName?.trim() || "-"}
              motherName={detail.student.motherName?.trim() || "-"}
              parentPhone={
                detail.student.fatherPhone?.trim() ||
                detail.student.phone?.trim() ||
                "-"
              }
              feesRecordingDisabled={isSelectedInactive}
              autoPrintPaymentId={autoPrintPaymentId}
              onAutoPrintDone={() => setAutoPrintPaymentId(null)}
              onPaymentsChanged={() => {
                if (detail.student.id) void refreshFeesForStudent(detail.student.id);
              }}
              onPaymentDeleted={(result) => {
                if (detail.student.id) removePaymentForStudent(detail.student.id, result);
              }}
            />
          </div>

          <div role="tabpanel" hidden={tab !== "certificates"}>
            <Certificates certificates={detail.certificates} />
          </div>
        </div>
      )}

      {!detail && selectedId && !listLoading && (
        <div className="rounded-2xl border border-line bg-elev-1">
          <EmptyState icon={UserSearch} title="Student not found" description="They may have been removed, or the filters exclude them." />
        </div>
      )}

      {!detail && !selectedId && !listLoading && students.length > 0 && (
        <div className="rounded-2xl border border-line bg-elev-1">
          <EmptyState
            icon={UserSearch}
            title="Pick a student"
            description="Search by name or admission number, or narrow the list with the filters above."
          />
        </div>
      )}

      {feesModalOpen && detail && !isSelectedInactive ? (
        <StudentFeesPaymentModal
          studentId={detail.student.id}
          studentName={detail.student.name}
          initialFeeBreakdown={feeBreakdown ?? getFeeBreakdownCached(detail.student.id)}
          breakdownPending={feeBreakdownPending}
          onClose={() => setFeesModalOpen(false)}
          onSuccess={(result) => {
            setFeesModalOpen(false);
            if (result.payment.id) setAutoPrintPaymentId(result.payment.id);
            void refreshFeesForStudent(detail.student.id, result);
          }}
          onPaymentFailed={(message) => {
            alert(message);
            void refreshFeesForStudent(detail.student.id);
          }}
        />
      ) : null}

      {!detail && !selectedId && !listLoading && students.length === 0 && (
        <EmptyState icon={Users} title="No students found" description="Try a different class, section or status." />
      )}
    </SaPage>
  );
}

type ProfileTab = "overview" | "fees" | "transactions" | "certificates";

const PROFILE_TABS: { value: ProfileTab; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "fees", label: "Fees" },
  { value: "transactions", label: "Transactions" },
  { value: "certificates", label: "Certificates" },
];

export default function StudentDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-fg-muted">
          <Spinner />
        </div>
      }
    >
      <StudentDetailsPageContent />
    </Suspense>
  );
}
