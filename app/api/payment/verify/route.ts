import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import { tenantDb as prisma } from "@/lib/db/tenantContext";
import type { PaymentAuditActor } from "@/lib/fees/paymentAudit";
import { logger } from "@/lib/logger";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";
import { toClientErrorMessage } from "@/lib/errors/errorInfo";
import { getPlatformUpi, getSchoolUpi, platformUpiProblem, upiTestMode } from "@/lib/payments/upi/client";
import { isPlatformPurpose, settleOnlinePayment } from "@/lib/payments/settleOnlinePayment";

const verifyPaymentBodySchema = z.object({
  order_id: z.string().min(1).max(40),
  /** "utr": the payer typed the 12-digit UTR; "simulate": UPI_TEST_MODE only. Omitted = just check. */
  action: z.enum(["utr", "simulate"]).optional(),
  utr: z.string().optional(),
});

/** Shown as the actor on history rows written when the checkout confirms a payment. */
const VERIFY_ACTOR: PaymentAuditActor = { userId: null, name: "Payment verification (UPI checkout)", role: "SYSTEM" };

/**
 * POST /api/payment/verify { order_id, action?, utr? }
 *
 * Polled by the checkout dialog while the parent pays. Reads the bank-alert inbox of the account
 * the payment was created against (throttled inside the library) and, once the credit is seen,
 * marks the Payment SUCCESS and credits the fee / workshop / subscription — exactly once.
 * Nothing in the request is trusted: the payment is looked up by the caller's own studentId and
 * the amount comes from the stored Payment.
 */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "STUDENT" || !session.user.studentId) {
    return NextResponse.json({ message: "Only students can verify their payments" }, { status: 403 });
  }
  const studentId = session.user.studentId;

  // The dialog polls every 5 seconds for up to 15 minutes (~180 calls).
  const verifyLimit = await rateLimit(rateLimitKey("payment-verify", studentId), 400, 10 * 60);
  if (!verifyLimit.allowed) {
    return NextResponse.json(
      { message: `Too many requests. Please try again in ${Math.ceil(verifyLimit.resetInSeconds / 60)} minute(s).` },
      { status: 429 }
    );
  }

  try {
    const parsedBody = verifyPaymentBodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsedBody.success) {
      return NextResponse.json({ message: "Missing order_id for verification" }, { status: 400 });
    }
    const { order_id: orderId, action, utr } = parsedBody.data;

    const existing = await prisma.payment.findFirst({
      where: { studentId, transactionId: orderId, gateway: "UPI_ONLINE" },
      select: {
        id: true,
        status: true,
        purpose: true,
        upiPaymentId: true,
        eventRegistrationId: true,
        student: { select: { schoolId: true } },
      },
    });
    if (!existing || !existing.upiPaymentId) {
      return NextResponse.json({ message: "Payment not found" }, { status: 404 });
    }

    let upi;
    if (isPlatformPurpose(existing.purpose)) {
      if (platformUpiProblem()) return NextResponse.json({ message: "Online payment isn't set up yet" }, { status: 503 });
      upi = getPlatformUpi();
    } else {
      const schoolUpi = await getSchoolUpi(existing.student.schoolId);
      if (!schoolUpi.ok) return NextResponse.json({ message: schoolUpi.reason }, { status: 503 });
      upi = schoolUpi.upi;
    }

    let claim: { result: string; triesLeft: number } | null = null;
    let upiPayment;
    if (action === "utr") {
      const claimed = await upi.claimUtr(existing.upiPaymentId, utr ?? "");
      claim = { result: claimed.result, triesLeft: claimed.triesLeft };
      upiPayment = claimed.payment;
    } else if (action === "simulate") {
      if (!upiTestMode()) return NextResponse.json({ message: "Not available" }, { status: 403 });
      upiPayment = await upi.simulatePayment(existing.upiPaymentId);
    } else {
      upiPayment = await upi.getPayment(existing.upiPaymentId);
    }
    // The account was changed since the order was created: its payments can no longer be checked.
    if (!upiPayment) {
      return NextResponse.json({ message: "This payment can no longer be checked. Please start again." }, { status: 410 });
    }

    if (upiPayment.status === "paid" || upiPayment.status === "underpaid") {
      await settleOnlinePayment(upiPayment, VERIFY_ACTOR);
    }

    const [payment, fee] = await Promise.all([
      prisma.payment.findUnique({ where: { id: existing.id } }),
      existing.eventRegistrationId || isPlatformPurpose(existing.purpose)
        ? null
        : prisma.studentFee.findUnique({ where: { studentId } }),
    ]);

    return NextResponse.json(
      {
        status: upiPayment.status,
        upi: await upi.toPublic(upiPayment, false),
        payment,
        ...(fee ? { fee } : {}),
        ...(existing.eventRegistrationId && payment?.status === "SUCCESS" ? { eventRegistration: { paymentStatus: "PAID" } } : {}),
        ...(claim ? { claim } : {}),
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === "BAD_UTR") {
      return NextResponse.json({ message: "The UTR is the 12-digit number shown in your UPI app after paying." }, { status: 400 });
    }
    if (code === "TOO_MANY_TRIES") {
      return NextResponse.json({ message: "Too many tries. Please contact the school office with your UTR." }, { status: 429 });
    }
    logger.error("Verify payment error:", error);
    return NextResponse.json({ message: toClientErrorMessage(error, "Internal server error") }, { status: 500 });
  }
}

export const maxDuration = 30;
