/**
 * Whether a school may use the product right now, from its plan fields. Pure (no DB) so the JWT
 * callback, the middleware gate, API routes and the UI all agree.
 *
 *   LEGACY   billing not enforced (schools that predate plans, or exempted by a Super Admin)
 *   TRIAL    free trial, until trialEndsAt
 *   ACTIVE   paid plan, until subscriptionEndsAt
 *   EXPIRED  trial or plan has ended: every user of the school is locked out until a plan is bought
 */

export type PlanStatus = "LEGACY" | "TRIAL" | "ACTIVE";
export type AccessState = PlanStatus | "EXPIRED";

export type SchoolPlanFields = {
  planStatus: string | null;
  trialEndsAt: Date | string | null;
  subscriptionEndsAt: Date | string | null;
};

const toMs = (v: Date | string | null | undefined): number | null => {
  if (!v) return null;
  const ms = v instanceof Date ? v.getTime() : Date.parse(v);
  return Number.isFinite(ms) ? ms : null;
};

/**
 * Epoch ms after which the school is locked, or null when access never lapses (LEGACY).
 * A TRIAL/ACTIVE school with no end date is treated as already ended (0) rather than unlimited.
 */
export function accessEndsAtMs(school: SchoolPlanFields): number | null {
  if (school.planStatus === "TRIAL") return toMs(school.trialEndsAt) ?? 0;
  if (school.planStatus === "ACTIVE") {
    // A school that paid during its trial keeps whichever end is later.
    return Math.max(toMs(school.subscriptionEndsAt) ?? 0, toMs(school.trialEndsAt) ?? 0);
  }
  return null;
}

export function accessState(school: SchoolPlanFields, now = Date.now()): AccessState {
  const endsAt = accessEndsAtMs(school);
  if (endsAt === null) return "LEGACY";
  if (now >= endsAt) return "EXPIRED";
  return school.planStatus === "TRIAL" ? "TRIAL" : "ACTIVE";
}

/** True when a JWT/session `accessEndsAt` says the school's access is over. Missing/null = not locked. */
export function isAccessOver(accessEndsAt: unknown, now = Date.now()): boolean {
  return typeof accessEndsAt === "number" && now >= accessEndsAt;
}

export function daysLeft(endsAtMs: number, now = Date.now()): number {
  return Math.max(0, Math.ceil((endsAtMs - now) / 86_400_000));
}

/** API paths a locked school may still call (sign-in/out, buying a plan). */
export const LOCKED_API_ALLOWLIST = ["/api/auth/", "/api/billing/", "/api/trial/", "/api/cron/", "/api/health"];

/** Portal pages that redirect to the subscription page when the school is locked. */
export const LOCKED_PAGE_PREFIXES = ["/schooladmin", "/teacher", "/parent", "/chairman"];

export function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((p) => (p.endsWith("/") ? pathname.startsWith(p) : pathname === p || pathname.startsWith(`${p}/`)));
}
