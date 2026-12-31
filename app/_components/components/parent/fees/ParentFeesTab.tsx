"use client";

import { AlertCircle } from "lucide-react";
import { EmptyState } from "../../common/ui";
import { Sheet, DiaryPage, DiaryHeader } from "../kit/diary";
import ParentTimellyLoader from "../ParentTimellyLoader";
import FeePaymentReceiptTemplate from "../../pdf/FeePaymentReceiptTemplate";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";
import { DueReportSection, FeeSummarySection, PaymentHistorySection, useParentFeesState } from "./shared";

export default function ParentFeesTab() {
  const { fee, loading, error, generatingPdfId, receiptData, receiptRef, dueHeadRows, transactions, handleDownloadInvoice } =
    useParentFeesState();
  const { t } = useParentT();

  const header = <DiaryHeader eyebrow={t("common.yourChild")} title={t("nav.fees")} description={t("fee.desc")} />;

  if (loading && !fee) {
    return (
      <DiaryPage>
        {header}
        <ParentTimellyLoader preset="fees" className="w-full" />
      </DiaryPage>
    );
  }

  if (error || !fee) {
    return (
      <DiaryPage>
        {header}
        <Sheet>
          <EmptyState
            icon={AlertCircle}
            title={error ? t("fee.loadError") : t("fee.notSetup")}
            description={error ? t("common.loadFailed") : t("fee.contactOffice")}
          />
        </Sheet>
      </DiaryPage>
    );
  }

  const progress = fee.finalFee > 0 ? Math.min((fee.amountPaid / fee.finalFee) * 100, 100) : 0;

  return (
    <DiaryPage>
      {header}
      <FeeSummarySection fee={fee} progress={progress} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5 xl:gap-8">
        <div className="xl:col-span-3">
          <DueReportSection fallbackRows={dueHeadRows} />
        </div>
        <div className="xl:col-span-2">
          <PaymentHistorySection transactions={transactions} generatingPdfId={generatingPdfId} onDownloadInvoice={handleDownloadInvoice} />
        </div>
      </div>
      <FeePaymentReceiptTemplate ref={receiptRef} data={receiptData} singleCopy showSignature={false} />
    </DiaryPage>
  );
}
