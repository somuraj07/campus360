"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Clock, Smartphone, X } from "lucide-react";
import { Alert, TextInput, btnClass } from "./ui";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

/** What the server returns for a UPI payment (codemode-upi-pay's public payment). */
export type UpiCheckoutPayment = {
  id: string;
  status: "pending" | "expired" | "paid" | "underpaid";
  amount: number;
  payAmount: number;
  upiId: string;
  payeeName: string;
  link: string;
  qr?: string;
  expiresAt: string;
  serverTime: string;
  testMode?: boolean;
};

export type UpiCheckResult = {
  payment?: UpiCheckoutPayment;
  /** Outcome of a UTR claim. */
  claim?: { result: string; triesLeft: number } | null;
  /** Set when the request failed. */
  error?: string;
};

type Props = {
  payment: UpiCheckoutPayment;
  title: string;
  /** Ask the server whether the money has arrived (polled every 5 seconds). */
  check: () => Promise<UpiCheckResult>;
  /** "I've paid": the 12-digit UTR from the payer's UPI app. */
  claimUtr: (utr: string) => Promise<UpiCheckResult>;
  /** Test mode only. */
  simulate?: () => Promise<UpiCheckResult>;
  onPaid: () => void;
  onClose: () => void;
};

const rupees = (n: number) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

/**
 * UPI checkout: QR on a computer, "open UPI app" on a phone, a countdown, and a UTR fallback.
 * The payer sends the exact amount shown (price + a few paise) to the payee's UPI ID; the dialog
 * polls the server, which confirms the payment from the bank's credit alert. Used for school
 * fees, workshops, parent subscriptions and school plans.
 * Text goes through the parent-portal dictionary (English outside the parent portal).
 */
export default function UpiCheckoutDialog({ payment: initial, title, check, claimUtr, simulate, onPaid, onClose }: Props) {
  const { t } = useParentT();
  const [payment, setPayment] = useState(initial);
  const [now, setNow] = useState(() => Date.now());
  const [utr, setUtr] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // The server's clock decides expiry; this is the offset to it, for the countdown only.
  const [skew] = useState(() => Date.parse(initial.serverTime) - Date.now());
  const paidRef = useRef(false);

  const apply = useCallback(
    (p: UpiCheckoutPayment | undefined) => {
      if (!p) return;
      setPayment((prev) => ({ ...prev, ...p, qr: prev.qr }));
      if (p.status === "paid" && !paidRef.current) {
        paidRef.current = true;
        onPaid();
      }
    },
    [onPaid]
  );

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Keep the latest `check` without restarting the poll on every parent render.
  const checkRef = useRef(check);
  useEffect(() => {
    checkRef.current = check;
  }, [check]);
  useEffect(() => {
    if (payment.status !== "pending" && payment.status !== "expired") return;
    let stopped = false;
    const poll = async () => {
      try {
        const result = await checkRef.current();
        if (!stopped) apply(result.payment);
      } catch {
        // offline for a moment: the next poll retries
      }
    };
    // An expired QR can still be settled by a late bank alert, so keep checking, just less often.
    const timer = setInterval(poll, payment.status === "pending" ? 5000 : 20000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [payment.status, apply]);

  const run = async (action: () => Promise<UpiCheckResult>) => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      if (result.error) setMessage(result.error);
      apply(result.payment);
      if (result.claim?.result === "not_found") setMessage(t("upi.utrNotFound", { n: result.claim.triesLeft }));
      else if (result.claim?.result === "used") setMessage(t("upi.utrUsed"));
    } catch {
      setMessage(t("upi.checkFailed"));
    } finally {
      setBusy(false);
    }
  };

  const secondsLeft = Math.max(0, Math.floor((Date.parse(payment.expiresAt) - (now + skew)) / 1000));
  const expired = payment.status === "expired" || (payment.status === "pending" && secondsLeft === 0);
  const paise = Math.round((payment.payAmount - payment.amount) * 100);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-overlay p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upi-checkout-title"
        className="max-h-dvh w-full overflow-y-auto rounded-t-2xl border border-line bg-surface text-left shadow-pop sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id="upi-checkout-title" className="text-base font-semibold text-fg">
              {title}
            </h2>
            <p className="mt-0.5 truncate text-xs text-fg-subtle">
              {t("upi.payTo", { name: payment.payeeName })} · {payment.upiId}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("upi.close")} className="rounded-lg p-1.5 text-fg-subtle hover:bg-elev-2 hover:text-fg">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {payment.status === "paid" ? (
            <div className="py-6 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Check size={24} />
              </span>
              <p className="mt-3 text-base font-semibold text-fg">{t("upi.received")}</p>
              <p className="mt-1 text-sm text-fg-muted">{t("upi.receivedDesc")}</p>
            </div>
          ) : payment.status === "underpaid" ? (
            <Alert tone="warning">{t("upi.underpaid", { amt: rupees(payment.payAmount) })}</Alert>
          ) : expired ? (
            <div className="space-y-3">
              <Alert tone="warning">{t("upi.expired")}</Alert>
              <button type="button" onClick={onClose} className={`${btnClass("secondary")} w-full`}>
                {t("upi.startAgain")}
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-line bg-elev-1 p-4 text-center">
                <p className="text-xs text-fg-subtle">{t("upi.payExactly")}</p>
                <p className="mt-0.5 text-3xl font-semibold tracking-tight text-fg">{rupees(payment.payAmount)}</p>
                <p className="mt-1 text-xs text-fg-subtle">{t("upi.paiseNote", { amt: rupees(payment.amount), paise })}</p>
              </div>

              {payment.qr && (
                <div
                  className="mx-auto hidden w-56 rounded-xl bg-white p-3 sm:block [&>svg]:h-auto [&>svg]:w-full"
                  // SVG markup generated by our own server (codemode-upi-pay qrSvg), not user content.
                  dangerouslySetInnerHTML={{ __html: payment.qr }}
                />
              )}
              <p className="hidden text-center text-xs text-fg-subtle sm:block">{t("upi.scan")}</p>

              <a href={payment.link} className={`${btnClass("primary")} h-11 w-full sm:hidden`}>
                <Smartphone size={16} /> {t("upi.openApp")}
              </a>

              <p className="flex items-center justify-center gap-1.5 text-xs text-fg-muted">
                <Clock size={13} />
                {t("upi.waiting", { time: `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}` })}
              </p>

              {payment.testMode && simulate && (
                <button type="button" disabled={busy} onClick={() => run(simulate)} className={`${btnClass("secondary")} w-full`}>
                  Test mode: simulate payment
                </button>
              )}
            </>
          )}

          {(payment.status === "pending" || payment.status === "expired") && (
            <form
              className="border-t border-line pt-4"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => claimUtr(utr));
              }}
            >
              <p className="text-[13px] font-medium text-fg">{t("upi.alreadyPaid")}</p>
              <p className="mt-0.5 text-xs text-fg-subtle">{t("upi.utrHint")}</p>
              <div className="mt-2 flex gap-2">
                <TextInput
                  value={utr}
                  onChange={(e) => setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  inputMode="numeric"
                  placeholder={t("upi.utrPlaceholder")}
                  aria-label={t("upi.utrPlaceholder")}
                  className="font-mono"
                />
                <button type="submit" disabled={busy || utr.length !== 12} className={`${btnClass("secondary")} h-11 shrink-0`}>
                  {busy ? t("upi.checking") : t("upi.verify")}
                </button>
              </div>
            </form>
          )}
          {message && <p className="text-xs text-amber-700 dark:text-amber-300">{message}</p>}
        </div>
      </div>
    </div>
  );
}
