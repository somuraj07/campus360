import type { Payment as UpiPayment } from "codemode-upi-pay";
import prisma from "@/lib/db";
import { runInTenantScope, tenantDb } from "@/lib/db/tenantContext";
import { invalidateFeeListServerCaches } from "@/lib/fees/feeListServerCache";
import { recordPaymentAudit, type PaymentAuditActor } from "@/lib/fees/paymentAudit";
import { lockStudentFee } from "@/lib/fees/lockStudentFee";
import { ensureReceiptNo } from "@/lib/fees/receiptNumber";
import { createNotification } from "@/lib/notificationService";
import { logger } from "@/lib/logger";

/**
 * Applies a confirmed UPI credit to our Payment row: the one place an online payment becomes
 * SUCCESS, shared by the checkout poll (/api/payment/verify), the UTR claim and the reconcile cron.
 *
 * Double-credit safety: the flip to SUCCESS is a conditional `updateMany` inside the
 * transaction; only the caller whose update affects 1 row credits the fee / marks the workshop
 * paid / starts the subscription, so concurrent callers can never apply one payment twice.
 *
 * The discovery read uses the owner connection (the cron has no tenant); every write runs
 * inside `runInTenantScope(payment.student.schoolId)`.
 */

export type SettleOutcome = "SUCCESS" | "ALREADY" | "UNDERPAID" | "PENDING" | "UNKNOWN";

const PARENT_SUBSCRIPTION_DAYS = 365;

export async function settleOnlinePayment(upi: UpiPayment, actor: PaymentAuditActor): Promise<SettleOutcome> {
  if (upi.status !== "paid" && upi.status !== "underpaid") return "PENDING";

  const p = await prisma.payment.findUnique({
    where: { upiPaymentId: upi.id },
    select: {
      id: true,
      studentId: true,
      amount: true,
      status: true,
      purpose: true,
      eventRegistrationId: true,
      student: { select: { schoolId: true, userId: true } },
    },
  });
  if (!p) return "UNKNOWN";
  if (p.status === "SUCCESS") return "ALREADY";
  const schoolId = p.student.schoolId;

  if (upi.status === "underpaid") {
    // Less than the asked amount arrived. Nothing is credited automatically: the school sees the
    // UTR on the failed payment and records what was actually received as an offline payment.
    const marked = await runInTenantScope(schoolId, () =>
      tenantDb.$transaction(async (tx) => {
        const flipped = await tx.payment.updateMany({
          where: { id: p.id, status: "PENDING" },
          data: { status: "FAILED", upiUtr: upi.utr },
        });
        if (flipped.count !== 1) return false;
        await recordPaymentAudit(tx, {
          schoolId,
          paymentId: p.id,
          studentId: p.studentId,
          action: "STATUS",
          actor,
          summary: `Status PENDING -> FAILED (underpaid: received ${upi.paidAmount} of ${upi.payAmount}, UTR ${upi.utr})`,
          before: { status: "PENDING" },
          after: { status: "FAILED", utr: upi.utr, paidAmount: upi.paidAmount },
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
    if (marked) logger.warn(`[upi] payment ${p.id} underpaid (school ${schoolId})`);
    return "UNDERPAID";
  }

  const credited = await runInTenantScope(schoolId, () =>
    tenantDb.$transaction(async (tx) => {
      // FAILED is included: the cron gives up on a QR that expired unpaid, but the money (or the
      // parent's UTR) can still turn up inside the library's 48-hour claim window.
      const flipped = await tx.payment.updateMany({
        where: { id: p.id, status: { in: ["PENDING", "FAILED"] } },
        data: { status: "SUCCESS", upiUtr: upi.utr, upiPayAmount: upi.payAmount },
      });
      if (flipped.count !== 1) return false;

      await recordPaymentAudit(tx, {
        schoolId,
        paymentId: p.id,
        studentId: p.studentId,
        action: "STATUS",
        actor,
        summary: `Status ${p.status} -> SUCCESS (UPI credit confirmed from the bank alert, UTR ${upi.utr})`,
        before: { status: p.status },
        after: { status: "SUCCESS", utr: upi.utr, paidAmount: upi.paidAmount, matchedBy: upi.matchedBy },
      });

      if (p.purpose === "PARENT_SUBSCRIPTION") {
        const latest = await tx.parentSubscription.findFirst({
          where: { studentId: p.studentId, schoolId },
          orderBy: { currentPeriodEnd: "desc" },
          select: { currentPeriodEnd: true },
        });
        const start = new Date(Math.max(Date.now(), latest?.currentPeriodEnd?.getTime() ?? 0));
        await tx.parentSubscription.create({
          data: {
            studentId: p.studentId,
            schoolId,
            status: "ACTIVE",
            isTrial: false,
            startedAt: start,
            currentPeriodEnd: new Date(start.getTime() + PARENT_SUBSCRIPTION_DAYS * 86_400_000),
            amount: p.amount,
            paymentId: p.id,
          },
        });
        return true;
      }

      await ensureReceiptNo(tx, schoolId, p.id);
      if (p.eventRegistrationId) {
        await tx.eventRegistration.update({
          where: { id: p.eventRegistrationId },
          data: { paymentStatus: "PAID", paymentId: p.id },
        });
      } else {
        const fee = await lockStudentFee(tx, p.studentId);
        if (fee) {
          const newPaid = fee.amountPaid + p.amount;
          await tx.studentFee.update({
            where: { studentId: p.studentId },
            data: { amountPaid: newPaid, remainingFee: Math.max(fee.finalFee - newPaid, 0) },
          });
        }
      }
      return true;
    })
  );

  if (!credited) return "ALREADY";
  invalidateFeeListServerCaches(schoolId);
  if (p.student.userId && p.purpose !== "PARENT_SUBSCRIPTION" && !p.eventRegistrationId) {
    createNotification(p.student.userId, "FEES", "Payment received", `₹${p.amount.toLocaleString()} payment received successfully`).catch(() => {});
  }
  return "SUCCESS";
}

/** Which UPI account an online payment was created against. */
export function isPlatformPurpose(purpose: string | null | undefined): boolean {
  return purpose === "PARENT_SUBSCRIPTION";
}
