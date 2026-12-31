"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { btnClass, fieldClass, fieldLabelClass } from "../../common/ui";
import { refundPayment } from "@/lib/api/refund";

export interface TransactionItem {
  id: string;
  amount: number;
  gateway: string;
  transactionId: string | null;
  hyperpgStatus?: string | null;
  hyperpgStatusId?: number | null;
  hyperpgTxnId?: string | null;
  hyperpgRefunded?: boolean | null;
  hyperpgAmountRefunded?: number | null;
  createdAt: string;
  collectedByName?: string | null;
  collectedByUserId?: string | null;
  student: {
    id: string;
    admissionNumber?: string;
    user?: { name: string | null; email?: string | null };
    class?: { name: string; section: string | null } | null;
  };
  refundable: number;
}

interface RefundModalProps {
  transaction: TransactionItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function RefundModal({ transaction, onClose, onSuccess }: RefundModalProps) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  if (!transaction) return null;

  const maxAmount = transaction.refundable;
  const amountNum = parseFloat(amount) || 0;
  const isValid = amountNum > 0 && amountNum <= maxAmount;

  const handleSubmit = async () => {
    if (!isValid) {
      alert("Enter a valid refund amount");
      return;
    }
    setSaving(true);
    try {
      const { ok, data } = await refundPayment({
        paymentId: transaction.id,
        amount: amountNum,
        reason: reason.trim() || undefined,
      });
      if (!ok) {
        alert(data.message || "Failed to process refund");
        return;
      }
      onSuccess();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const studentName = transaction.student.user?.name || transaction.student.admissionNumber || "—";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4" role="dialog" aria-modal="true" aria-labelledby="refund-title">
      <form
        className="w-full max-w-md rounded-2xl border border-line bg-surface shadow-pop"
        onSubmit={(e) => {
          e.preventDefault();
          if (isValid && !saving) void handleSubmit();
        }}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h3 id="refund-title" className="text-[15px] font-semibold text-fg">
              Refund payment
            </h3>
            <p className="mt-0.5 text-xs text-fg-subtle">{studentName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-elev-2 hover:text-fg"
          >
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4 px-5 py-4">
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-elev-1 px-3 py-2.5">
              <dt className="text-xs text-fg-subtle">Paid</dt>
              <dd className="mt-0.5 font-semibold text-fg tabular-nums">₹{transaction.amount.toLocaleString("en-IN")}</dd>
            </div>
            <div className="rounded-xl border border-line bg-elev-1 px-3 py-2.5">
              <dt className="text-xs text-fg-subtle">Max refundable</dt>
              <dd className="mt-0.5 font-semibold text-fg tabular-nums">₹{maxAmount.toLocaleString("en-IN")}</dd>
            </div>
          </dl>
          <label className="block">
            <span className={fieldLabelClass}>Refund amount (₹)</span>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              min={0}
              max={maxAmount}
              step={0.01}
              placeholder={`Up to ${maxAmount.toLocaleString("en-IN")}`}
              className={`${fieldClass} tabular-nums`}
              autoFocus
            />
          </label>
          <label className="block">
            <span className={fieldLabelClass}>
              Reason <span className="font-normal text-fg-subtle">(optional)</span>
            </span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Duplicate payment"
              className={fieldClass}
            />
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
          <button type="button" onClick={onClose} className={btnClass("ghost")}>
            Cancel
          </button>
          <button type="submit" disabled={!isValid || saving} className={btnClass("primary")}>
            {saving ? "Processing…" : "Process refund"}
          </button>
        </div>
      </form>
    </div>
  );
}
