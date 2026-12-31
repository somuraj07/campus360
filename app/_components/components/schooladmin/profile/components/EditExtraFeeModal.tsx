"use client";

import { useEffect, useState } from "react";
import { DollarSign, Tag, AlertCircle } from "lucide-react";
import { patchExtraFee } from "@/lib/api/hostelMessFees";

type Props = {
  extraFeeId: string;
  initialName: string;
  initialAmount: number;
  /** When set, controls two-installment display for this head in student fee UI. */
  initialSplitIntoTwoInstallments?: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

export const EditExtraFeeModal = ({
  extraFeeId,
  initialName,
  initialAmount,
  initialSplitIntoTwoInstallments = false,
  onClose,
  onSuccess,
}: Props) => {
  const [name, setName] = useState(initialName);
  const [amount, setAmount] = useState(String(initialAmount));
  const [splitIntoTwoInstallments, setSplitIntoTwoInstallments] = useState(
    Boolean(initialSplitIntoTwoInstallments)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setName(initialName);
    setAmount(String(initialAmount));
    setSplitIntoTwoInstallments(Boolean(initialSplitIntoTwoInstallments));
    setError("");
  }, [extraFeeId, initialName, initialAmount, initialSplitIntoTwoInstallments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const feeAmount = parseFloat(amount);
    if (!name.trim()) {
      setError("Please enter a fee name.");
      return;
    }
    if (isNaN(feeAmount) || feeAmount <= 0) {
      setError("Please enter a valid positive fee amount.");
      return;
    }

    try {
      setLoading(true);
      const { ok, data: body } = await patchExtraFee(encodeURIComponent(extraFeeId), {
        name: name.trim(),
        amount: feeAmount,
        // Always send combined total when editing a two-installment head so amount
        // corrections apply even if the checkbox was toggled off by mistake.
        ...(splitIntoTwoInstallments || initialSplitIntoTwoInstallments
          ? { combinedInstallmentTotal: feeAmount }
          : {}),
        splitIntoTwoInstallments,
      });

      if (!ok) {
        throw new Error(body.message || "Failed to update extra fee");
      }

      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay ">
      <div className="bg-surface border border-line rounded-[2rem] w-full max-w-md overflow-hidden shadow-pop relative">
        <div className="p-6">
          <h2 className="text-2xl font-bold text-fg mb-2">Edit extra fee</h2>
          <p className="text-fg-muted text-sm mb-6">
            Update the name or amount. Totals on affected student fee records adjust when the amount changes. Enabling
            two installments creates separate 1st and 2nd rows in the database (50% + 50%), each with its own balance.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-500/10 text-red-700 dark:text-red-400 text-sm rounded-xl border border-red-500/20">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-fg-muted mb-1.5">Fee name</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Tag className="w-5 h-5 text-fg-subtle" />
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-well border-line border text-fg rounded-xl pl-10 pr-4 py-2.5 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all placeholder:text-fg-faint"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-fg-muted mb-1.5">Amount (₹)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <DollarSign className="w-5 h-5 text-fg-subtle" />
                </div>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full bg-well border-line border text-fg rounded-xl pl-10 pr-4 py-2.5 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all placeholder:text-fg-faint"
                  required
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-well px-3 py-3 text-sm text-fg">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong bg-well text-primary focus:ring-primary/40"
                checked={splitIntoTwoInstallments}
                onChange={(e) => setSplitIntoTwoInstallments(e.target.checked)}
              />
              <span>
                <span className="font-medium text-fg">Two installments (50% + 50%)</span>
                <span className="mt-0.5 block text-xs text-fg-subtle">
                  Saves two fee heads in the database so each installment can be paid and edited separately.
                </span>
              </span>
            </label>

            <div className="flex items-center gap-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 px-4 rounded-xl font-semibold text-fg-muted bg-elev-1 hover:bg-elev-3 transition-colors"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-3 px-4 rounded-xl font-semibold text-on-primary bg-primary hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={loading}
              >
                {loading ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
