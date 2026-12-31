"use client";

import { Loader2, X } from "lucide-react";
import { Alert, btnClass, fieldClass, fieldLabelClass } from "../../../common/ui";
import { useParentT, type MsgKey } from "@/app/_components/i18n/parent/ParentI18n";
import { certificateTypes } from "./parentCertificatesHelpers";

/** Bottom sheet on phones, centred dialog on larger screens. */
export function RequestCertificateModal({
  requestLoading,
  onClose,
  message,
  certificateType,
  setCertificateType,
  requestReason,
  setRequestReason,
  onSubmit,
}: {
  requestLoading: boolean;
  onClose: () => void;
  message: { key: MsgKey; type: "success" | "error" } | null;
  certificateType: string;
  setCertificateType: (v: string) => void;
  requestReason: string;
  setRequestReason: (v: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useParentT();
  return (
    <div className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-overlay" onClick={() => !requestLoading && onClose()} aria-hidden="true" />
      <div className="shadow-pop relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-line bg-surface sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="text-[17px] font-semibold text-fg">{t("cert.request")}</h3>
          <button
            type="button"
            onClick={() => !requestLoading && onClose()}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted transition hover:bg-elev-2 hover:text-fg"
            aria-label={t("chrome.cancel")}
          >
            <X size={18} />
          </button>
        </div>
        <form
          className="flex flex-1 flex-col overflow-y-auto"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <div className="space-y-4 p-5">
            {message?.type === "error" && <Alert tone="error">{t(message.key)}</Alert>}
            <label className="block">
              <span className={fieldLabelClass}>{t("cert.f.type")}</span>
              <select value={certificateType} onChange={(e) => setCertificateType(e.target.value)} className={fieldClass}>
                <option value="">{t("cert.f.choose")}</option>
                {certificateTypes.map((v) => (
                  <option key={v} value={v}>
                    {t(`ct.${v}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={fieldLabelClass}>{t("lv.f.reason")}</span>
              <textarea
                value={requestReason}
                onChange={(e) => setRequestReason(e.target.value)}
                rows={4}
                placeholder={t("cert.f.reasonPh")}
                className={`${fieldClass} h-28 resize-none py-3`}
              />
            </label>
          </div>
          <div className="mt-auto flex gap-3 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button type="button" onClick={onClose} disabled={requestLoading} className={`${btnClass("secondary")} h-11 flex-1`}>
              {t("chrome.cancel")}
            </button>
            <button type="submit" disabled={requestLoading} className={`${btnClass("primary")} h-11 flex-1`}>
              {requestLoading && <Loader2 size={16} className="animate-spin" />}
              {requestLoading ? t("lv.sending") : t("lv.send")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
