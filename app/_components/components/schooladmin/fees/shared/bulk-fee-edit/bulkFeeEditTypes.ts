export type PlanItem = {
  studentId: string;
  admissionNumber: string;
  name: string | null;
  className: string;
  action: "CREATE" | "UPDATE" | "SKIP";
  reason?: string;
  currentAmount: number;
  newAmount: number;
  delta: number;
  paidOnHead: number;
};
export type Plan = { headName: string; amount: number; items: PlanItem[]; willChange: number; skipped: number; totalDelta: number };

export type HistoryRow = {
  id: string;
  headName: string;
  amount: number;
  status: string;
  actorName: string | null;
  studentCount: number;
  totalDelta: number;
  createdAt: string;
  undoneAt: string | null;
  undoneByName: string | null;
};

export function fmtBulkEditDate(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "-"
    : d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
