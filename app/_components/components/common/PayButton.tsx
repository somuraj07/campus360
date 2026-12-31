"use client";

import { useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { checkOnlinePayment, createPaymentOrder } from "@/lib/api/payment";
import UpiCheckoutDialog, { type UpiCheckoutPayment } from "./UpiCheckoutDialog";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

interface PayButtonProps {
  amount: number;
  onSuccess?: () => void;
  /** When paying from parent fees, pass "/parent?tab=fees" so redirect returns here */
  returnPath?: string;
  /** For workshop payments, pass event registration id so enrollment is updated on success */
  eventRegistrationId?: string;
  /** Optional override for API endpoint (default: /api/payment/create-order) */
  endpoint?: string;
  /** Optional fee selection when paying for fees (base components + extra fees) */
  feeSelection?: Array<
    | { headType: "BASE_COMPONENT"; componentIndex: number; componentName?: string }
    | { headType: "EXTRA_FEE"; extraFeeId: string }
  >;
  disabled?: boolean;
}

export default function PayButton({
  amount,
  onSuccess,
  returnPath,
  eventRegistrationId,
  endpoint = "/api/payment/create-order",
  feeSelection,
  disabled,
}: PayButtonProps) {
  const { t } = useParentT();
  const [loading, setLoading] = useState(false);
  const [checkout, setCheckout] = useState<{ orderId: string; payment: UpiCheckoutPayment } | null>(null);

  const payNow = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const normalizedAmount = Number(amount.toFixed(2));

      const { ok, status, data: order } = await createPaymentOrder(endpoint, {
        amount: normalizedAmount,
        ...(returnPath && { return_path: returnPath }),
        ...(eventRegistrationId && { event_registration_id: eventRegistrationId }),
        ...(feeSelection && feeSelection.length > 0 ? { fee_selection: feeSelection } : {}),
      });

      if (!ok) {
        const msg = order.details || order.error || order.message || "Unknown error";
        console.error(`Failed to create order: ${msg}`);
        // 503 = the school (or the platform) hasn't set up online payments.
        alert(t(status === 503 ? "pay.notConfigured" : "pay.failed"));
        setLoading(false);
        return;
      }

      if (order.order_id && order.payment) {
        // UPI checkout: the dialog shows the QR / app link and waits for the bank to confirm.
        setCheckout({ orderId: order.order_id, payment: order.payment as unknown as UpiCheckoutPayment });
        setLoading(false);
        return;
      }

      alert(t("pay.notConfigured"));
      setLoading(false);
    } catch (err) {
      console.error(err);
      alert(t("pay.failed"));
      setLoading(false);
    }
  };

  return (
    <>
    {checkout && (
      <UpiCheckoutDialog
        payment={checkout.payment}
        title={t("pay.cta", { amt: `₹${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` })}
        check={() => checkOnlinePayment(checkout.orderId)}
        claimUtr={(utr) => checkOnlinePayment(checkout.orderId, { action: "utr", utr })}
        simulate={() => checkOnlinePayment(checkout.orderId, { action: "simulate" })}
        onPaid={() => {
          // Leave the confirmation on screen for a moment, then refresh the caller's data.
          setTimeout(() => {
            setCheckout(null);
            onSuccess?.();
          }, 1800);
        }}
        onClose={() => setCheckout(null)}
      />
    )}
    <motion.button
      type="button"
      disabled={loading || disabled}
      whileHover={loading ? {} : { scale: 1.05, y: -2 }}
      whileTap={loading ? {} : { scale: 0.95 }}
      onClick={payNow}
      className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-teal-600 hover:to-emerald-500 disabled:from-emerald-600 disabled:to-teal-700 disabled:opacity-90 text-white py-4 rounded-xl font-semibold flex items-center justify-center gap-2 shadow-card border border-emerald-400/30 transition-all duration-300"
    >
      {loading ? (
        <>
          <Loader2 size={20} className="animate-spin" />
          {t("pay.starting")}
        </>
      ) : (
        <>
          <CreditCard size={20} />
          {t("pay.cta", {
            amt: `₹${Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          })}
        </>
      )}
    </motion.button>
    </>
  );
}
