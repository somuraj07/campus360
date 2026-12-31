import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import { tenantDb as prisma, runInTenantScope } from "@/lib/db/tenantContext";
import { logger } from "@/lib/logger";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";
import { toClientErrorMessage } from "@/lib/errors/errorInfo";
import { getPlatformUpi, platformUpiProblem } from "@/lib/payments/upi/client";

function generateOrderId(): string {
  const t = Date.now().toString(36).replace(/[^a-z0-9]/g, "").slice(-8);
  const r = Math.random().toString(36).replace(/[^a-z0-9]/g, "").slice(2, 6);
  return `SUB${t}${r}`.slice(0, 20);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "STUDENT" || !session.user.studentId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const orderLimit = await rateLimit(
    rateLimitKey("parent-subscription-create-order", session.user.studentId),
    20,
    10 * 60
  );
  if (!orderLimit.allowed) {
    return NextResponse.json(
      { error: `Too many payment attempts. Please try again in ${Math.ceil(orderLimit.resetInSeconds / 60)} minute(s).` },
      { status: 429 }
    );
  }

  try {
    const createOrderBodySchema = z.object({
      amount: z.union([z.number(), z.string()]).optional(),
      return_path: z.string().optional(),
    });
    const parsedBody = createOrderBodySchema.safeParse(await req.json().catch(() => ({})));
    const body = parsedBody.success ? parsedBody.data : {};
    // The price is the school's configured amount; an amount in the request is never trusted.
    void body;

    const student = await prisma.student.findUnique({
      where: { id: session.user.studentId },
      select: {
        id: true,
        schoolId: true,
        phoneNo: true,
        fatherName: true,
        user: { select: { name: true, email: true } },
        school: {
          select: {
            billingMode: true,
            parentSubscriptionAmount: true,
          },
        },
      },
    });
    if (!student || !student.school) {
      return NextResponse.json({ error: "Student or school not found" }, { status: 404 });
    }

    if (student.school.billingMode === "SCHOOL_PAID") {
      return NextResponse.json(
        { error: "This school is already on paid mode. No parent subscription required." },
        { status: 400 }
      );
    }

    const baseAmount =
      student.school.parentSubscriptionAmount ??
      (Number(process.env.PARENT_SUBSCRIPTION_AMOUNT_DEFAULT) || 0);

    if (!baseAmount || baseAmount < 1) {
      return NextResponse.json(
        { error: "Invalid subscription amount. Please contact school or superadmin." },
        { status: 400 }
      );
    }

    // Parent subscriptions are the platform's revenue: paid to the platform UPI account.
    if (platformUpiProblem()) {
      return NextResponse.json(
        { error: "Online payment isn't set up yet", details: "Please contact support." },
        { status: 503 }
      );
    }

    const amountNumber = Number(baseAmount.toFixed(2));
    const orderId = generateOrderId();
    let upiPayment;
    try {
      upiPayment = await getPlatformUpi().createPayment({
        amount: amountNumber,
        orderId,
        customer: (student.user?.name || student.fatherName || "Parent").trim().slice(0, 120),
        note: "Parent subscription",
        metadata: { studentId: student.id, schoolId: student.schoolId, purpose: "PARENT_SUBSCRIPTION" },
      });
    } catch (upiError: unknown) {
      logger.error("UPI subscription payment error:", upiError);
      return NextResponse.json(
        { error: "Could not start the payment", details: "Please try again in a few minutes." },
        { status: 503 }
      );
    }

    await runInTenantScope(student.schoolId, () => prisma.payment.create({
      data: {
        studentId: student.id,
        amount: amountNumber,
        gateway: "UPI_ONLINE",
        upiPaymentId: upiPayment.id,
        upiPayAmount: upiPayment.payAmount,
        status: "PENDING",
        transactionId: orderId,
        purpose: "PARENT_SUBSCRIPTION",
      },
    }));

    return NextResponse.json({
      gateway: "UPI_ONLINE",
      order_id: orderId,
      amount: amountNumber,
      payment: upiPayment,
    });
  } catch (err: unknown) {
    logger.error("Parent subscription order error:", err);
    return NextResponse.json(
      {
        error: "Failed to create subscription order",
        details: toClientErrorMessage(err, "Unknown error"),
      },
      { status: 500 }
    );
  }
}

