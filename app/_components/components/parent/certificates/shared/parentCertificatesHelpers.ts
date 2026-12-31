export interface CertificateRequest {
  id: string;
  certificateType: string | null;
  reason: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  updatedAt?: string;
  issuedDate: string | null;
  tcDocumentUrl: string | null;
  student: {
    user: { name: string | null };
  };
}

export interface Certificate {
  id: string;
  title: string;
  description: string | null;
  issuedDate: string;
  certificateUrl: string | null;
  student: {
    user: { name: string | null };
  };
}

/** Values the API accepts; labels come from the `ct.<VALUE>` translation keys. */
export const certificateTypes = [
  "TRANSFER",
  "BONAFIDE",
  "CHARACTER",
  "CONDUCT",
  "MIGRATION",
  "LEAVING",
  "PROVISIONAL",
  "ATTENDANCE",
  "MEDICAL",
  "SPORTS",
  "ACHIEVEMENT",
  "OTHER",
] as const;

export function formatDate(iso: string | null | undefined, locale = "en-IN") {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}
