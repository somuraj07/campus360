"use client";

import { useRouter } from "next/navigation";
import { Receipt } from "lucide-react";
import { EmptyState, LoadingBlock, Panel } from "../../common/ui";
import RefundModal from "./RefundModal";
import type { Class } from "./types";
import {
  schoolAdminStudentDetailsFeesUrl,
  warmSchoolAdminStudentDetails,
} from "./studentDetailsNav";
import InlinePagination from "../schooladmincomponents/InlinePagination";
import { useFeeTransactionsListState, FeeTransactionsFilters, FeeTransactionsMobileList, FeeTransactionsTable } from "./shared/fee-transactions-list";

interface FeeTransactionsListProps {
  schoolId: string | null;
  classes: Class[];
  onSuccess: () => void;
}

export default function FeeTransactionsList({
  schoolId,
  classes,
  onSuccess,
}: FeeTransactionsListProps) {
  const router = useRouter();
  const {
    PAGE_SIZE,
    loading,
    sectionLoading,
    selectedClassId,
    setSelectedClassId,
    selectedSection,
    setSelectedSection,
    selectedYear,
    setSelectedYear,
    studentSearch,
    setStudentSearch,
    refundTarget,
    setRefundTarget,
    page,
    setPage,
    collectorOptions,
    selectedCollectorUserId,
    setSelectedCollectorUserId,
    sectionOptions,
    yearOptions,
    filteredTransactions,
    totalPages,
    paginatedTransactions,
    onRefundSuccess,
  } = useFeeTransactionsListState({ schoolId, classes, onSuccess });

  const openStudent = (studentId: string) => router.push(schoolAdminStudentDetailsFeesUrl(studentId));
  const prefetchStudent = (studentId: string) => {
    warmSchoolAdminStudentDetails(studentId);
    router.prefetch(schoolAdminStudentDetailsFeesUrl(studentId));
  };

  const rangeLabel =
    filteredTransactions.length > PAGE_SIZE
      ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filteredTransactions.length)} of ${filteredTransactions.length.toLocaleString("en-IN")}`
      : `${filteredTransactions.length.toLocaleString("en-IN")} payment${filteredTransactions.length === 1 ? "" : "s"}`;

  return (
    <Panel title="Payments" description={rangeLabel} icon={Receipt} bodyClassName="p-0">
      <FeeTransactionsFilters
        studentSearch={studentSearch}
        setStudentSearch={setStudentSearch}
        selectedCollectorUserId={selectedCollectorUserId}
        setSelectedCollectorUserId={setSelectedCollectorUserId}
        collectorOptions={collectorOptions}
        selectedYear={selectedYear}
        setSelectedYear={setSelectedYear}
        yearOptions={yearOptions}
        selectedClassId={selectedClassId}
        setSelectedClassId={setSelectedClassId}
        classes={classes}
        selectedSection={selectedSection}
        setSelectedSection={setSelectedSection}
        sectionLoading={sectionLoading}
        sectionOptions={sectionOptions}
      />

      {loading ? (
        <LoadingBlock label="Loading transactions…" />
      ) : filteredTransactions.length === 0 ? (
        <EmptyState icon={Receipt} title="No transactions" description="Nothing matches these filters." />
      ) : (
        <>
          <FeeTransactionsMobileList
            transactions={paginatedTransactions}
            onOpenStudent={openStudent}
            onPrefetchStudent={prefetchStudent}
            onRefund={setRefundTarget}
          />
          <FeeTransactionsTable
            transactions={paginatedTransactions}
            onOpenStudent={openStudent}
            onPrefetchStudent={prefetchStudent}
            onRefund={setRefundTarget}
          />
          {totalPages > 1 ? (
            <div className="border-t border-line px-5 py-3">
              <InlinePagination page={page} totalPages={totalPages} onChange={setPage} />
            </div>
          ) : null}
        </>
      )}

      <RefundModal transaction={refundTarget} onClose={() => setRefundTarget(null)} onSuccess={onRefundSuccess} />
    </Panel>
  );
}
