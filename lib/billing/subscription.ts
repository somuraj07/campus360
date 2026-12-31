import type { Payment as UpiPayment } from "codemode-upi-pay";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { activeStudentWhere } from "@/lib/students/studentStatus";
import { accessEndsAtMs, accessState, type SchoolPlanFields } from "@/lib/billing/access";
import { isBillingCycle, isPlanKey, periodEnd } from "@/lib/billing/plans";
import { getUpiPay } from "@/lib/billing/upiPay";
import { withFreshReads } from "@/lib/cache/freshReads";

/**
 * Platform billing for a school. Owner connection on purpose: these tables have RLS with no
 * policy (invisible to the tenant role), the cron settles payments with no session at all, and
 * billing must keep working while the school itself is locked. Every query is still filtered by
 * the schoolId the caller resolved from the session.
 */

export async function getSchoolBilling(schoolId: string) {
  const [school, studentCount] = await withFreshReads(() => Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        id: true,
        name: true,
        planStatus: true,
        trialEndsAt: true,
        subscriptionPlan: true,
        subscriptionCycle: true,
        subscriptionEndsAt: true,
      },
    }),
    prisma.student.count({ where: { schoolId, ...activeStudentWhere } }),
  ]));
  if (!school) return null;
  return { school, studentCount, state: accessState(school), endsAt: accessEndsAtMs(school) };
}

export type SettleResult = "PAID" | "UNDERPAID" | "ALREADY" | "UNKNOWN" | "PENDING";

/**
 * Apply a confirmed UPI credit to the school's plan. Idempotent: the PENDING -> PAID flip is a
 * conditional update inside the transaction, so the poll, the UTR claim and the cron can all call
 * this for the same payment and the period is only added once.
 */
export async function settleSubscriptionPayment(upi: UpiPayment): Promise<SettleResult> {
  if (upi.status !== "paid" && upi.status !== "underpaid") return "PENDING";

  const row = await prisma.schoolSubscriptionPayment.findUnique({ where: { upiPaymentId: upi.id } });
  if (!row) return "UNKNOWN";
  if (row.status === "PAID" || row.status === "UNDERPAID") return "ALREADY";

  if (upi.status === "underpaid") {
    // Money arrived but less than the price: no access is granted; a Super Admin sorts it out by hand.
    await prisma.schoolSubscriptionPayment.updateMany({
      where: { id: row.id, status: { in: ["PENDING", "EXPIRED"] } },
      data: { status: "UNDERPAID", utr: upi.utr, paidAmount: upi.paidAmount, paidAt: new Date() },
    });
    logger.warn("subscription_payment_underpaid", `payment=${row.id} school=${row.schoolId}`);
    return "UNDERPAID";
  }

  if (!isPlanKey(row.plan) || !isBillingCycle(row.cycle)) return "UNKNOWN";
  const cycle = row.cycle;

  const applied = await prisma.$transaction(async (tx) => {
    // Read and lock in one raw query (never served from the query cache): two payments confirmed together
    // must add two periods, so the second has to start from the end date the first one wrote.
    const [school] = await tx.$queryRaw<SchoolPlanFields[]>`
      SELECT "planStatus", "trialEndsAt", "subscriptionEndsAt" FROM "School" WHERE id = ${row.schoolId} FOR UPDATE
    `;
    if (!school) return false;

    // Renewing early adds on to the time already paid for (or left on the trial).
    const now = Date.now();
    const currentEnd = accessEndsAtMs(school) ?? 0;
    const start = new Date(Math.max(now, currentEnd));
    const end = periodEnd(start, cycle);

    const flipped = await tx.schoolSubscriptionPayment.updateMany({
      where: { id: row.id, status: { in: ["PENDING", "EXPIRED"] } },
      data: {
        status: "PAID",
        utr: upi.utr,
        paidAmount: upi.paidAmount,
        paidAt: upi.paidAt ? new Date(upi.paidAt) : new Date(),
        periodStart: start,
        periodEnd: end,
      },
    });
    if (flipped.count !== 1) return false;

    await tx.school.update({
      where: { id: row.schoolId },
      data: {
        planStatus: "ACTIVE",
        subscriptionPlan: row.plan,
        subscriptionCycle: cycle,
        subscriptionEndsAt: end,
        // The school pays centrally, so parents never see the per-parent paywall.
        billingMode: "SCHOOL_PAID",
      },
    });
    return true;
  });

  return applied ? "PAID" : "ALREADY";
}

/**
 * Cron: read the inbox, then settle every checkout that is still open. Covers a school admin who
 * paid and closed the tab before the page saw the confirmation.
 */
export async function reconcilePendingSubscriptionPayments() {
  const upi = getUpiPay();
  const sync = await upi.sync();

  const since = new Date(Date.now() - 3 * 86_400_000);
  const pending = await prisma.schoolSubscriptionPayment.findMany({
    where: { status: "PENDING", createdAt: { gte: since } },
    select: { id: true, upiPaymentId: true },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  let settled = 0;
  let expired = 0;
  for (const row of pending) {
    const payment = await upi.getPayment(row.upiPaymentId, { sync: false });
    if (!payment) continue;
    if (payment.status === "paid" || payment.status === "underpaid") {
      const result = await settleSubscriptionPayment(payment);
      if (result === "PAID") settled++;
    } else if (payment.status === "expired" && Date.parse(payment.expiresAt) + 48 * 3_600_000 < Date.now()) {
      // Past the window in which a late bank alert or a UTR claim could still match it.
      await prisma.schoolSubscriptionPayment.updateMany({ where: { id: row.id, status: "PENDING" }, data: { status: "EXPIRED" } });
      expired++;
    }
  }

  return { inboxRead: sync.ran, inboxError: sync.error, alerts: sync.alerts, checked: pending.length, settled, expired };
}
