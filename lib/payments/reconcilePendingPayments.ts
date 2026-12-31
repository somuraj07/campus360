import type { UpiPay } from "codemode-upi-pay";
import prisma from "@/lib/db";
import { runInTenantScope, tenantDb } from "@/lib/db/tenantContext";
import { recordPaymentAudit, type PaymentAuditActor } from "@/lib/fees/paymentAudit";
import { logger } from "@/lib/logger";
import { getPlatformUpi, getSchoolUpi, platformUpiProblem } from "@/lib/payments/upi/client";
import { isPlatformPurpose, settleOnlinePayment } from "@/lib/payments/settleOnlinePayment";

/**
 * Reconciles online (UPI) Payments still PENDING — the parent paid and closed the tab before the
 * checkout saw the confirmation — by reading each account's bank-alert inbox and settling what
 * has arrived. Also gives up on QR codes that expired unpaid.
 *
 * Deliberately on the owner connection (`@/lib/db`) for the discovery query: it scans every
 * school in one pass, so there is no single tenant to scope to. Every write runs inside
 * `runInTenantScope(payment.student.schoolId)`. Callers must authenticate first (see the
 * CRON_SECRET check in app/api/cron/reconcile-payments/route.ts).
 *
 * Double-credit safety lives in settleOnlinePayment (conditional PENDING -> SUCCESS flip).
 */

/** Shown as the actor on history rows written by this job. */
const RECONCILE_ACTOR: PaymentAuditActor = { userId: null, name: "Payment reconcile job", role: "SYSTEM" };

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // older than this needs a human
const MAX_PER_RUN = 1000;
// Stop starting new payments after this long: the cron routes are cut off at 60 seconds.
const TIME_BUDGET_MS = 40_000;
// A QR that expired this long ago can no longer be matched by a late alert or a UTR claim
// (the library's 48-hour claim window), so the payment is closed as FAILED.
const GIVE_UP_AFTER_EXPIRY_MS = 48 * 60 * 60 * 1000;

export type ReconcileResult = {
  checked: number;
  succeeded: number;
  failed: number;
  stillPending: number;
  errors: number;
  staleNeedingReview: number;
};

export async function reconcilePendingPayments(now = new Date()): Promise<ReconcileResult> {
  const result: ReconcileResult = { checked: 0, succeeded: 0, failed: 0, stillPending: 0, errors: 0, staleNeedingReview: 0 };

  const where = { status: "PENDING", gateway: "UPI_ONLINE", upiPaymentId: { not: null } };

  result.staleNeedingReview = await prisma.payment.count({
    where: { ...where, createdAt: { lt: new Date(now.getTime() - MAX_AGE_MS) } },
  });

  const pending = await prisma.payment.findMany({
    where: { ...where, createdAt: { gte: new Date(now.getTime() - MAX_AGE_MS) } },
    // Newest first: abandoned QR codes stay PENDING for 48 hours, and must not hold up a payment made just now.
    orderBy: { createdAt: "desc" },
    take: MAX_PER_RUN,
    select: {
      id: true,
      studentId: true,
      purpose: true,
      upiPaymentId: true,
      eventRegistrationId: true,
      student: { select: { schoolId: true } },
    },
  });

  // One client, and one inbox read, per account (a school's own, or the platform's).
  const clients = new Map<string, UpiPay | null>();
  const clientFor = async (schoolId: string, purpose: string): Promise<UpiPay | null> => {
    const key = isPlatformPurpose(purpose) ? "platform" : schoolId;
    if (clients.has(key)) return clients.get(key)!;
    let upi: UpiPay | null = null;
    if (key === "platform") {
      upi = platformUpiProblem() ? null : getPlatformUpi();
    } else {
      const school = await getSchoolUpi(schoolId);
      upi = school.ok ? school.upi : null;
    }
    if (upi) {
      const sync = await upi.sync().catch(() => null);
      if (sync?.error) logger.warn(`[reconcile] inbox read failed for ${key}: ${sync.error}`);
    } else {
      logger.warn(`[reconcile] no UPI account configured for ${key}`);
    }
    clients.set(key, upi);
    return upi;
  };

  const startedAt = Date.now();
  for (const p of pending) {
    if (Date.now() - startedAt > TIME_BUDGET_MS) {
      logger.warn(`[reconcile] out of time after ${result.checked} of ${pending.length} payments; the next run continues`);
      break;
    }
    result.checked += 1;
    const schoolId = p.student.schoolId;
    try {
      const upi = await clientFor(schoolId, p.purpose);
      if (!upi) {
        result.errors += 1;
        continue;
      }
      const upiPayment = await upi.getPayment(p.upiPaymentId!, { sync: false });
      if (!upiPayment) {
        // Created against an account the school has since replaced: nothing left to check it with.
        result.errors += 1;
        continue;
      }

      if (upiPayment.status === "paid" || upiPayment.status === "underpaid") {
        const outcome = await settleOnlinePayment(upiPayment, RECONCILE_ACTOR);
        if (outcome === "SUCCESS") {
          result.succeeded += 1;
          logger.info(`[reconcile] payment ${p.id} recovered as SUCCESS`);
        } else if (outcome === "UNDERPAID") {
          result.failed += 1;
        }
        continue;
      }

      const expiredFor = now.getTime() - Date.parse(upiPayment.expiresAt);
      if (upiPayment.status === "expired" && expiredFor > GIVE_UP_AFTER_EXPIRY_MS) {
        const failed = await runInTenantScope(schoolId, () =>
          tenantDb.$transaction(async (tx) => {
            const flipped = await tx.payment.updateMany({ where: { id: p.id, status: "PENDING" }, data: { status: "FAILED" } });
            if (flipped.count !== 1) return false;
            await recordPaymentAudit(tx, {
              schoolId,
              paymentId: p.id,
              studentId: p.studentId,
              action: "STATUS",
              actor: RECONCILE_ACTOR,
              summary: "Status PENDING -> FAILED (the UPI QR expired and no payment arrived)",
              before: { status: "PENDING" },
              after: { status: "FAILED" },
            });
            if (p.eventRegistrationId) {
              // Another checkout for the same registration may already have paid for it.
              await tx.eventRegistration.updateMany({
                where: { id: p.eventRegistrationId, paymentStatus: { not: "PAID" } },
                data: { paymentStatus: "FAILED" },
              });
            }
            return true;
          })
        );
        if (failed) result.failed += 1;
      } else {
        result.stillPending += 1;
      }
    } catch (error) {
      result.errors += 1;
      logger.error(`[reconcile] payment ${p.id} failed`, error);
    }
  }

  if (result.staleNeedingReview > 0) {
    logger.warn(`[reconcile] ${result.staleNeedingReview} PENDING payment(s) older than 7 days need manual review`);
  }
  return result;
}
