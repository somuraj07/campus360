"use client";

import { useEffect, useState } from "react";
import { Receipt, ShieldCheck, Clock, CreditCard } from "lucide-react";
import { DiaryHeader, DiaryPage, Sheet, Stamp } from "../kit/diary";
import ParentTimellyLoader from "../ParentTimellyLoader";
import PayButton from "../../common/PayButton";
import {
  fetchParentSubscriptionHistory,
  fetchParentSubscriptionStatus,
} from "@/lib/api/parentSubscription";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

type StatusResponse = {
  status: "ACTIVE" | "EXPIRED";
  isTrial: boolean;
  billingMode: string;
  amount: number;
  remainingDays: number | null;
  expiresAt: string | null;
  trialDays?: number;
  deactivated?: boolean;
  message?: string;
};

type HistoryItem = {
  id: string;
  amount: number;
  createdAt: string;
  transactionId: string | null;
};

export default function ParentSubscriptionTab() {
  const { t, locale } = useParentT();
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const [statusResult, historyResult] = await Promise.all([
          fetchParentSubscriptionStatus(),
          fetchParentSubscriptionHistory(),
        ]);
        if (!cancelled) {
          if (statusResult.ok) setStatus(statusResult.data as StatusResponse);
          else setError("status");
          if (historyResult.ok) setHistory(historyResult.data.payments ?? []);
        }
      } catch {
        if (!cancelled) setError("load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <ParentTimellyLoader preset="subscription" className="w-full max-w-2xl" />
      </div>
    );
  }

  if (status?.deactivated) {
    return (
      <div className="max-w-3xl mx-auto mt-6">
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center">
          <ShieldCheck className="w-8 h-8 text-red-700 dark:text-red-300 mx-auto mb-2" />
          <h2 className="text-lg font-semibold text-fg mb-1">{t("sub.deactivated.title")}</h2>
          <p className="text-sm text-red-800 dark:text-red-100">
            {status.message ?? t("sub.deactivated.body")}
          </p>
        </div>
      </div>
    );
  }

  const isActive = status?.status === "ACTIVE";
  const showPayButton =
    status &&
    status.billingMode === "PARENT_SUBSCRIPTION" &&
    status.status !== "ACTIVE" &&
    !status.isTrial;

  return (
    <DiaryPage>
      <DiaryHeader eyebrow={t("set.eyebrow")} title={t("nav.subscription")} description={t("sub.subtitle")} />

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-800 dark:text-red-200">
          {error === "status" ? t("sub.err.status") : t("common.loadFailed")}
        </div>
      )}

      {status && (
        <section className="flex flex-col items-start gap-4 rounded-2xl border border-line bg-elev-1 p-5 sm:p-8 md:flex-row md:items-center md:gap-8">
          <div className="flex-1 space-y-2">
            <h2 className="flex flex-wrap items-center gap-x-4 gap-y-2 font-display text-[22px] font-medium leading-tight tracking-tight text-fg">
              {t("sub.status")}
              {isActive && status.billingMode !== "SCHOOL_PAID" && !status.isTrial && <Stamp tone="green">{t("chat.st.active")}</Stamp>}
            </h2>
            <p className="text-sm text-fg-muted">
              {status.billingMode === "SCHOOL_PAID"
                ? t("sub.schoolPaid")
                : isActive
                ? status.isTrial
                  ? t("sub.trialActive")
                  : t("sub.active")
                : t("sub.inactive")}
            </p>
            {status.billingMode === "PARENT_SUBSCRIPTION" && (
              <>
                <p className="text-sm text-fg mt-1">
                  <span className="text-fg-muted">{t("sub.planAmount")}&nbsp;</span>
                  <span className="font-semibold">
                    ₹{(status.amount || 0).toLocaleString("en-IN")}
                    <span className="text-xs text-fg-muted">&nbsp;{t("sub.perYear")}</span>
                  </span>
                </p>
                {typeof status.trialDays === "number" && status.trialDays > 0 && (
                  <p className="text-xs text-fg-muted mt-1">
                    {t("sub.freeTrial")}{" "}
                    <span className="font-semibold text-fg">
                      {t(status.trialDays > 1 ? "common.daysCount" : "common.dayCount", { n: status.trialDays })}
                    </span>
                  </p>
                )}
                {status.remainingDays != null && status.remainingDays > 0 && (
                  <p className="text-xs text-fg-muted flex items-center gap-1 mt-1">
                    <Clock className="w-3.5 h-3.5 text-primary" />
                    {status.isTrial ? t("sub.trialEndsIn") : t("sub.expiresIn")}{" "}
                    <span className="font-semibold text-fg">
                      {t(status.remainingDays > 1 ? "common.daysCount" : "common.dayCount", { n: status.remainingDays })}
                    </span>
                  </p>
                )}
              </>
            )}
          </div>

          {showPayButton && (
            <div className="w-full md:w-64">
              <PayButton
                amount={status.amount > 0 ? status.amount : 1}
                endpoint="/api/parent/subscription/create-order"
                returnPath="/parent?tab=subscription"
                onSuccess={() => {
                  window.location.href = "/parent?tab=subscription";
                }}
              />
              <p className="mt-2 text-[11px] text-fg-subtle flex items-center gap-1">
                <CreditCard className="w-3 h-3" />
                {t("sub.securePayment")}
              </p>
            </div>
          )}
        </section>
      )}

      <Sheet title={t("sub.invoices")} icon={Receipt}>
        {history.length === 0 ? (
          <p className="text-sm text-fg-subtle py-4">
            {t("sub.noInvoices")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-medium text-fg-subtle">
                  <th className="py-2 pr-4 text-left">{t("sub.col.date")}</th>
                  <th className="py-2 pr-4 text-left">{t("sub.col.amount")}</th>
                  <th className="py-2 pr-4 text-left">{t("sub.col.orderId")}</th>
                  <th className="py-2 pr-4 text-left">{t("sub.col.invoice")}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((p) => (
                  <tr key={p.id} className="border-b border-line-subtle last:border-0">
                    <td className="py-2 pr-4 text-fg">
                      {new Date(p.createdAt).toLocaleString(locale)}
                    </td>
                    <td className="py-2 pr-4 text-fg">
                      ₹{p.amount.toLocaleString("en-IN")}
                    </td>
                    <td className="py-2 pr-4 font-mono text-xs text-fg-muted">
                      {p.transactionId ?? "-"}
                    </td>
                    <td className="py-2 pr-4">
                      <a
                        href={`/api/payment/receipt?paymentId=${encodeURIComponent(p.id)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        {t("sub.download")}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Sheet>
    </DiaryPage>
  );
}

