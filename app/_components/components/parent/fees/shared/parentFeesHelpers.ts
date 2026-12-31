export type DueHeadRow = {
  key: string;
  label: string;
  total: number;
  paid: number;
  due: number;
  status: { label: string; tone: "green" | "gold" | "red" | "navy" };
};

export function formatPaymentMethod(method?: string) {
  const m = String(method || "").trim().toUpperCase();
  if (!m) return "—";
  if (m === "OFFLINE" || m === "CASH" || m === "OFFLINE_CASH") return "Cash";
  if (m === "UPI" || m === "OFFLINE_UPI") return "UPI";
  if (m === "CHEQUE" || m === "OFFLINE_CHEQUE") return "Cheque";
  if (m === "DD" || m === "OFFLINE_DD") return "Demand draft";
  if (m === "ONLINE" || m === "OFFLINE_ONLINE") return "Online";
  if (m === "BANK_TRANSFER" || m === "OFFLINE_BANK_TRANSFER") return "Bank transfer";
  if (m === "CARD" || m === "OFFLINE_CARD") return "Card";
  if (m === "HYPERPG") return "Online gateway";
  if (m === "UPI_ONLINE") return "Online (UPI)";
  if (m === "OFFLINE_OTHERS" || m === "OTHERS") return "Others";
  if (m.startsWith("OFFLINE_")) {
    return m
      .slice("OFFLINE_".length)
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return method || "—";
}

/** Exact rupees: whole amounts as "₹1,50,000", fractional ones keep their paise ("₹999.60"). */
export function formatRupee(n: number) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const whole = Number.isInteger(v);
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function headStatus(due: number, total: number) {
  if (total <= 0) return { label: "N/A", tone: "navy" as const };
  if (due <= 0) return { label: "Paid", tone: "green" as const };
  if (due < total) return { label: "Partial", tone: "gold" as const };
  return { label: "Due", tone: "red" as const };
}

/** Translation key for a payment method label (UPI and unknown methods stay as returned). */
export const PAYMENT_METHOD_KEYS: Record<string, "fee.pm.cash" | "fee.pm.cheque" | "fee.pm.dd" | "fee.pm.online" | "fee.pm.bank" | "fee.pm.card" | "fee.pm.gateway" | "fee.pm.others"> = {
  Cash: "fee.pm.cash",
  Cheque: "fee.pm.cheque",
  "Demand draft": "fee.pm.dd",
  Online: "fee.pm.online",
  "Bank transfer": "fee.pm.bank",
  Card: "fee.pm.card",
  "Online gateway": "fee.pm.gateway",
  Others: "fee.pm.others",
};

export const HEAD_STATUS_KEYS = { Paid: "fee.st.paid", Partial: "fee.st.partial", Due: "fee.st.due", "N/A": "fee.st.na" } as const;
