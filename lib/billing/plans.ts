/**
 * School plans. A school picks the tier that covers its student count; the price is per school,
 * not per student. Pure data + maths, shared by the server (the authority on price) and the
 * subscription page.
 *
 * To change pricing, edit PLANS / ANNUAL_MONTHS_CHARGED only — nothing else hard-codes an amount.
 */

export type PlanKey = "STARTER" | "GROWTH" | "PRO" | "UNLIMITED";
export type BillingCycle = "MONTHLY" | "ANNUAL";

export type Plan = {
  key: PlanKey;
  name: string;
  /** Largest student count the tier covers; null = no limit. */
  maxStudents: number | null;
  /** Rupees per month. */
  monthly: number;
};

export const PLANS: readonly Plan[] = [
  { key: "STARTER", name: "Starter", maxStudents: 200, monthly: 999 },
  { key: "GROWTH", name: "Growth", maxStudents: 500, monthly: 1999 },
  { key: "PRO", name: "Pro", maxStudents: 1000, monthly: 3500 },
  { key: "UNLIMITED", name: "Unlimited", maxStudents: null, monthly: 5999 },
];

/** Annual billing charges 10 months for 12 (two months free). */
export const ANNUAL_MONTHS_CHARGED = 10;

export const TRIAL_DAYS = 7;

export function isPlanKey(v: unknown): v is PlanKey {
  return typeof v === "string" && PLANS.some((p) => p.key === v);
}

export function isBillingCycle(v: unknown): v is BillingCycle {
  return v === "MONTHLY" || v === "ANNUAL";
}

export function getPlan(key: PlanKey): Plan {
  return PLANS.find((p) => p.key === key)!;
}

/** Price in rupees for one billing period. */
export function planPrice(key: PlanKey, cycle: BillingCycle): number {
  const plan = getPlan(key);
  return cycle === "ANNUAL" ? plan.monthly * ANNUAL_MONTHS_CHARGED : plan.monthly;
}

/** What a year on monthly billing would cost, minus the annual price. */
export function annualSaving(key: PlanKey): number {
  return getPlan(key).monthly * 12 - planPrice(key, "ANNUAL");
}

export function planCoversStudents(key: PlanKey, studentCount: number): boolean {
  const max = getPlan(key).maxStudents;
  return max === null || studentCount <= max;
}

/** Smallest tier that covers this many students. */
export function planForStudentCount(studentCount: number): Plan {
  return PLANS.find((p) => p.maxStudents === null || studentCount <= p.maxStudents)!;
}

/** End of a period that starts at `from`: one calendar month or one calendar year later. */
export function periodEnd(from: Date, cycle: BillingCycle): Date {
  const end = new Date(from.getTime());
  if (cycle === "ANNUAL") {
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    return end;
  }
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + 1);
  // 31 Jan + 1 month = 28/29 Feb, not 3 Mar.
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}

export function planLimitLabel(plan: Plan): string {
  return plan.maxStudents === null ? "More than 1,000 students" : `Up to ${plan.maxStudents.toLocaleString("en-IN")} students`;
}
