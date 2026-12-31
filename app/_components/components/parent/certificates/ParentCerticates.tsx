"use client";

import { Award, CheckCircle2, Clock, FilePlus2, XCircle } from "lucide-react";
import { Alert, btnClass } from "../../common/ui";
import { Stat, StatSheet, DiaryPage, DiaryHeader } from "../kit/diary";
import ApprovedCertificates from "./ApprovedCertificates";
import ParentTimellyLoader from "../ParentTimellyLoader";
import { CertificateRequestsSection, RequestCertificateModal, useParentCertificatesState } from "./shared";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

export default function ParentCertificatesTab() {
  const { t } = useParentT();
  const {
    certificateRequests,
    certificates,
    loading,
    studentName,
    showRequestModal,
    setShowRequestModal,
    certificateType,
    setCertificateType,
    requestReason,
    setRequestReason,
    requestLoading,
    message,
    handleRequestCertificate,
    pendingRequests,
    approvedRequests,
    rejectedRequests,
    totalIssued,
    approvedCertificatesToShow,
  } = useParentCertificatesState();

  const header = (
    <DiaryHeader
      eyebrow={t("common.yourChild")}
      title={t("nav.certificates")}
      description={t("cert.desc", { name: studentName || t("common.yourChild") })}
      actions={
        <button type="button" onClick={() => setShowRequestModal(true)} className={`${btnClass("primary")} h-11`}>
          <FilePlus2 size={17} />
          {t("cert.request")}
        </button>
      }
    />
  );

  if (loading && certificateRequests.length === 0 && certificates.length === 0) {
    return (
      <DiaryPage>
        {header}
        <ParentTimellyLoader preset="certificates" className="w-full" />
      </DiaryPage>
    );
  }

  return (
    <DiaryPage>
      {header}
      {message?.type === "success" && <Alert tone="success">{t(message.key)}</Alert>}

      <StatSheet phoneCols={2}>
        <Stat label={t("cert.kpi.ready")} value={totalIssued} icon={Award} tone="green" />
        <Stat label={t("lv.kpi.pending")} value={pendingRequests.length} icon={Clock} tone="gold" />
        <Stat label={t("lv.kpi.approved")} value={approvedRequests.length} icon={CheckCircle2} tone="sky" />
        <Stat label={t("lv.kpi.rejected")} value={rejectedRequests.length} icon={XCircle} tone="red" />
      </StatSheet>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:gap-6">
        <ApprovedCertificates certificates={approvedCertificatesToShow} />
        <CertificateRequestsSection loading={loading} certificateRequests={certificateRequests} />
      </div>

      {showRequestModal && (
        <RequestCertificateModal
          requestLoading={requestLoading}
          onClose={() => setShowRequestModal(false)}
          message={message}
          certificateType={certificateType}
          setCertificateType={setCertificateType}
          requestReason={requestReason}
          setRequestReason={setRequestReason}
          onSubmit={handleRequestCertificate}
        />
      )}
    </DiaryPage>
  );
}
