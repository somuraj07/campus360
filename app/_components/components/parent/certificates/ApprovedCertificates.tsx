"use client";

import { Award, Download } from "lucide-react";
import { EmptyState, btnClass } from "../../common/ui";
import { Sheet } from "../kit/diary";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";
import { formatDate, type Certificate } from "./shared/parentCertificatesHelpers";

/** Issued certificates as a simple list with one big download button each. */
const ApprovedCertificates = ({ certificates = [] }: { certificates?: Certificate[] }) => {
  const { t, locale } = useParentT();
  return (
    <Sheet title={t("cert.ready")} description={t("cert.readyDesc")} icon={Award} bodyClassName="">
      {certificates.length === 0 ? (
        <EmptyState icon={Award} title={t("cert.noneIssued")} description={t("cert.noneIssuedDesc")} />
      ) : (
        <ul className="divide-y divide-line-subtle">
          {certificates.map((cert) => (
            <li key={cert.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-fg">
                  <Award size={20} />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-[17px] font-medium text-fg">{cert.title}</p>
                  <p className="text-xs text-fg-subtle">
                    {formatDate(cert.issuedDate, locale)} · <span className="font-mono">CERT{cert.id.slice(-6).toUpperCase()}</span>
                  </p>
                </div>
              </div>
              {cert.certificateUrl ? (
                <a
                  href={cert.certificateUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("cert.downloadAria")}
                  className={`${btnClass("primary")} h-11 w-full sm:w-auto`}
                >
                  <Download size={16} />
                  {t("cert.download")}
                </a>
              ) : (
                <span className="text-xs text-fg-subtle sm:text-right">{t("cert.noPdf")}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
};

export default ApprovedCertificates;
