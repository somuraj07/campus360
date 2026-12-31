"use client";

import { CheckCircle2, Clock, Download, FileText, XCircle, type LucideIcon } from "lucide-react";
import { Badge, EmptyState, btnClass, type Tone } from "../../../common/ui";
import { Sheet, Stamp } from "../../kit/diary";
import ParentTimellyLoader from "../../ParentTimellyLoader";
import { useParentT, type MsgKey } from "@/app/_components/i18n/parent/ParentI18n";
import { certificateTypes, formatDate, type CertificateRequest } from "./parentCertificatesHelpers";

const STATUS: Record<CertificateRequest["status"], { tone: Tone; key: MsgKey; icon: LucideIcon; tint: string }> = {
  PENDING: { tone: "gold", key: "lv.st.PENDING", icon: Clock, tint: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  APPROVED: { tone: "green", key: "lv.st.APPROVED", icon: CheckCircle2, tint: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  REJECTED: { tone: "red", key: "lv.st.REJECTED", icon: XCircle, tint: "bg-red-500/10 text-red-700 dark:text-red-300" },
};

export function useCertTypeLabel() {
  const { t } = useParentT();
  return (type: string | null) =>
    type && (certificateTypes as readonly string[]).includes(type) ? t(`ct.${type as (typeof certificateTypes)[number]}`) : type || t("cert.generic");
}

export function CertificateRequestsSection({
  loading,
  certificateRequests,
}: {
  loading: boolean;
  certificateRequests: CertificateRequest[];
}) {
  const { t, locale } = useParentT();
  const typeLabel = useCertTypeLabel();
  const sorted = [...certificateRequests].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <Sheet title={t("cert.myRequests")} icon={FileText} bodyClassName="">
      {loading ? (
        <div className="p-5">
          <ParentTimellyLoader preset="certificates" compact className="w-full" />
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState icon={FileText} title={t("cert.noRequests")} description={t("cert.noRequestsDesc")} />
      ) : (
        <ul className="divide-y divide-line-subtle">
          {sorted.map((req) => {
            const st = STATUS[req.status] ?? STATUS.PENDING;
            const Icon = st.icon;
            const decided = req.status === "PENDING" ? null : req.issuedDate || req.updatedAt || null;
            return (
              <li key={req.id} className="flex gap-3 px-4 py-4 sm:px-6">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${st.tint}`}>
                  <Icon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[15px] font-semibold text-fg">{typeLabel(req.certificateType)}</p>
                    {req.status === "APPROVED" ? (
                      <Stamp tone="green">{t(st.key)}</Stamp>
                    ) : (
                      <Badge tone={st.tone} dot>
                        {t(st.key)}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-fg-subtle">
                    {t("cert.requestedOn", { date: formatDate(req.createdAt, locale) })}
                    {decided && <> · {t(req.status === "APPROVED" ? "cert.approvedOn" : "cert.rejectedOn", { date: formatDate(decided, locale) })}</>}
                  </p>
                  {req.reason && <p className="mt-1.5 text-sm text-fg-muted">{req.reason}</p>}
                  {req.status === "APPROVED" && req.tcDocumentUrl && (
                    <a
                      href={req.tcDocumentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className={`${btnClass("primary", "sm")} mt-2.5 h-9`}
                    >
                      <Download size={15} />
                      {t("cert.download")}
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
