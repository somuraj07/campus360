import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import { tenantDb as prisma, runInTenantScope } from "@/lib/db/tenantContext";
import { createNotification } from "@/lib/notificationService";
import { logger } from "@/lib/logger";
import { invalidateFeeListServerCaches } from "@/lib/fees/feeListServerCache";
import { lockStudentFee } from "@/lib/fees/lockStudentFee";
import { FEE_MUTATION_TX } from "@/lib/fees/prismaFeeMutationTx";
import { auditActorFromSession, paymentAuditSnapshot, recordPaymentAudit } from "@/lib/fees/paymentAudit";
import { toClientErrorMessage } from "@/lib/errors/errorInfo";

/** Thrown from inside the locked transaction to map back to a 4xx response, not a 500. */
class RefundRequestError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

const refundBodySchema = z.object({
  paymentId: z.string().min(1),
  amount: z.union([z.number(), z.string()]),
  reason: z.string().optional().nullable(),
});

async function getSchoolId(session: { user: { id: string; schoolId?: string | null } }) {
  let schoolId = session.user.schoolId;
  if (!schoolId) {
    const adminSchool = await prisma.school.findFirst({
      where: { admins: { some: { id: session.user.id } } },
      select: { id: true },
    });
    schoolId = adminSchool?.id ?? null;
  }
  return schoolId;
}

/**
 * POST /api/payment/refund
 * Refund a successful payment. School admin only.
 * Body: { paymentId: string, amount: number, reason?: string }
 */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const isAdmin = session.user.role === "SCHOOLADMIN" || session.user.role === "SUPERADMIN";
  if (!isAdmin) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  try {
    const schoolId = await getSchoolId(session);
    if (!schoolId) {
      return NextResponse.json({ message: "School not found" }, { status: 400 });
    }

    const rawBody = await req.json().catch(() => null);
    const parsedBody = refundBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        { message: "paymentId and amount (positive number) required" },
        { status: 400 }
      );
    }
    const { paymentId, amount: rawAmount, reason } = parsedBody.data;

    const amount = typeof rawAmount === "string" ? parseFloat(rawAmount) : rawAmount;
    if (!paymentId || typeof amount !== "number" || isNaN(amount) || amount <= 0) {
      return NextResponse.json(
        { message: "paymentId and amount (positive number) required" },
        { status: 400 }
      );
    }

    const payment = await prisma.payment.findFirst({
      where: { id: paymentId },
      include: {
        student: { include: { fee: true, user: { select: { id: true } } } },
      },
    });

    if (!payment) {
      return NextResponse.json({ message: "Payment not found" }, { status: 404 });
    }

    if (payment.student.schoolId !== schoolId) {
      return NextResponse.json({ message: "Payment does not belong to your school" }, { status: 403 });
    }

    if (payment.status !== "SUCCESS") {
      return NextResponse.json({ message: "Only successful payments can be refunded" }, { status: 400 });
    }

    if (payment.eventRegistrationId) {
      return NextResponse.json(
        { message: "Workshop/event payments cannot be refunded from fees" },
        { status: 400 }
      );
    }

    // Paid to the platform, not the school, and never part of the student's fee total.
    if (payment.purpose === "PARENT_SUBSCRIPTION") {
      return NextResponse.json({ message: "Parent subscription payments cannot be refunded from fees" }, { status: 400 });
    }

    if (!payment.student.fee) {
      return NextResponse.json({ message: "Fee record not found for this student" }, { status: 404 });
    }

    const reasonVal = typeof reason === "string" ? reason : null;
    const refundId = crypto.randomUUID();

    // Everything from here on — the refundable-amount check and the DB writes — runs
    // under one Postgres advisory lock keyed to this paymentId (held for the
    // transaction's lifetime). Without it, two concurrent refund requests for the same
    // payment could both read the same "already refunded" total, both pass the cap
    // check, and the student could be recorded as refunded more than they paid. The
    // lock serializes the second request behind the first instead.
    await runInTenantScope(payment.student.schoolId, () => prisma.$transaction(async (tx) => {
      // $executeRaw, not $queryRaw: the function returns void, which Prisma cannot read back as a row.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${paymentId}))`;

      const refundSumRows = (await tx.$queryRawUnsafe(
        'SELECT COALESCE(SUM(amount)::float, 0) as total FROM "Refund" WHERE "paymentId" = $1 AND status = $2',
        paymentId,
        "SUCCESS"
      )) as { total: number }[];
      const alreadyRefunded = refundSumRows[0]?.total ?? 0;
      const maxRefundable = payment.amount - alreadyRefunded;
      if (amount > maxRefundable) {
        throw new RefundRequestError(
          `Refund amount exceeds max refundable. Max: ₹${maxRefundable.toLocaleString()}`,
          400
        );
      }

      // No gateway call for any payment type. UPI has no refund API: for a payment made online
      // the school sends the money back from its own bank / UPI app, and this records it.
      const fee = await lockStudentFee(tx, payment.studentId);
      if (!fee) throw new RefundRequestError("Fee record not found for this student", 404);
      const newAmountPaid = Math.max(fee.amountPaid - amount, 0);
      const newRemaining = Math.max(fee.finalFee - newAmountPaid, 0);

      // If this payment has per-head allocations, create matching REFUND allocations.
      // This lets due-by-head calculations increase due for the same heads proportionally.
      const originalAllocations = await tx.paymentFeeAllocation.findMany({
        where: { paymentId, allocationType: "PAYMENT" },
        select: {
          headType: true,
          componentIndex: true,
          componentName: true,
          extraFeeId: true,
          allocatedAmount: true,
        },
      });

      const scale = payment.amount > 0 ? amount / payment.amount : 0;
      const refundAllocationsToCreate =
        originalAllocations.length > 0 && scale > 0
          ? (() => {
              const scaled = originalAllocations.map((a) => ({
                headType: a.headType,
                componentIndex: a.componentIndex,
                componentName: a.componentName,
                extraFeeId: a.extraFeeId,
                allocatedAmount: a.allocatedAmount * scale,
              }));

              const scaledTotal = scaled.reduce((s, a) => s + a.allocatedAmount, 0);
              const diff = amount - scaledTotal;
              if (Math.abs(diff) > 0.00001 && scaled.length > 0) {
                scaled[scaled.length - 1] = { ...scaled[scaled.length - 1], allocatedAmount: scaled[scaled.length - 1].allocatedAmount + diff };
              }

              return scaled.map((a) => ({
                paymentId,
                studentId: payment.studentId,
                allocationType: "REFUND",
                allocatedAmount: Math.max(a.allocatedAmount, 0),
                headType: a.headType,
                componentIndex: a.componentIndex,
                componentName: a.componentName,
                extraFeeId: a.extraFeeId,
              }));
            })()
          : [];

      await tx.$executeRawUnsafe(
        'INSERT INTO "Refund" (id, "paymentId", amount, reason, status, "createdAt") VALUES ($1, $2, $3, $4, $5, NOW())',
        refundId,
        paymentId,
        amount,
        reasonVal,
        "SUCCESS"
      );
      if (refundAllocationsToCreate.length > 0) {
        await tx.paymentFeeAllocation.createMany({ data: refundAllocationsToCreate });
      }
      await tx.studentFee.update({
        where: { studentId: payment.studentId },
        data: { amountPaid: newAmountPaid, remainingFee: newRemaining },
      });

      await recordPaymentAudit(tx, {
        schoolId: payment.student.schoolId,
        paymentId,
        studentId: payment.studentId,
        action: "REFUND",
        actor: auditActorFromSession(session),
        summary: `Refunded ${amount} of ${payment.amount}${reasonVal ? ` (${reasonVal})` : ""}`,
        before: paymentAuditSnapshot(payment),
        after: { refundId, refundAmount: amount, reason: reasonVal, alreadyRefundedBefore: alreadyRefunded },
      });
    }, FEE_MUTATION_TX));

    const refund = { id: refundId, paymentId, amount, reason: reasonVal, status: "SUCCESS" };

    const userId = payment.student.user?.id;
    if (userId) {
      createNotification(
        userId,
        "FEES",
        "Refund processed",
        `₹${amount.toLocaleString()} refunded for your fee payment`
      ).catch(() => {});
    }

    const paidOnline = payment.gateway === "UPI_ONLINE" || payment.gateway === "HYPERPG";
    const message = paidOnline
      ? `Refund recorded and the fee record is updated. Now send ₹${amount.toLocaleString()} back to the parent from your bank or UPI app: online payments are not refunded automatically.`
      : "Refund processed successfully (offline payment).";

    invalidateFeeListServerCaches(schoolId);

    return NextResponse.json(
      { refund, message },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof RefundRequestError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    logger.error("Refund error:", error);
    return NextResponse.json(
      { message: toClientErrorMessage(error, "Internal server error") },
      { status: 500 }
    );
  }
}
