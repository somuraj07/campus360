import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { requireSchoolId, requireSession } from "@/lib/auth/tenant";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";
import { getSchoolBilling } from "@/lib/billing/subscription";
import { getPlan, isBillingCycle, isPlanKey, planCoversStudents, planPrice } from "@/lib/billing/plans";
import { getUpiPay, upiConfigProblem } from "@/lib/billing/upiPay";

// Owner connection: platform billing tables (RLS, no policy); must work while the school is locked.

const bodySchema = z.object({ plan: z.string(), cycle: z.string() });

/**
 * POST /api/billing/checkout { plan, cycle } — School Admin starts a plan purchase.
 * The price comes from lib/billing/plans.ts, never from the request. Returns the UPI QR + link.
 * Asking again for the same plan while its QR is still valid returns the same payment.
 */
export async function POST(req: Request) {
  try {
    const auth = await requireSession();
    if (!auth.ok) return NextResponse.json({ message: auth.message }, { status: auth.status });
    if (auth.session.user.role !== "SCHOOLADMIN") {
      return NextResponse.json({ message: "Only the school administrator can buy a plan." }, { status: 403 });
    }
    const tenant = await requireSchoolId(auth.session);
    if (!tenant.ok) return NextResponse.json({ message: tenant.message }, { status: tenant.status });
    const schoolId = tenant.schoolId;

    const limited = await rateLimit(rateLimitKey("billing-checkout", schoolId), 20, 10 * 60);
    if (!limited.allowed) {
      return NextResponse.json({ message: "Too many attempts. Please wait a few minutes." }, { status: 429 });
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || !isPlanKey(parsed.data.plan) || !isBillingCycle(parsed.data.cycle)) {
      return NextResponse.json({ message: "Please choose a plan." }, { status: 400 });
    }
    const { plan, cycle } = parsed.data;

    if (upiConfigProblem()) {
      return NextResponse.json({ message: "Online payment isn't set up yet. Please contact support." }, { status: 503 });
    }

    const billing = await getSchoolBilling(schoolId);
    if (!billing) return NextResponse.json({ message: "School not found" }, { status: 404 });
    if (!planCoversStudents(plan, billing.studentCount)) {
      return NextResponse.json(
        { message: `Your school has ${billing.studentCount} students, which is more than the ${getPlan(plan).name} plan covers. Please choose a larger plan.` },
        { status: 400 }
      );
    }

    const amount = planPrice(plan, cycle);
    const upi = getUpiPay();
    const payment = await upi.createPayment({
      amount,
      orderId: `${schoolId}:${plan}:${cycle}`,
      customer: billing.school.name,
      note: `${getPlan(plan).name} ${cycle.toLowerCase()}`,
      metadata: { schoolId, plan, cycle },
    });

    await prisma.schoolSubscriptionPayment.upsert({
      where: { upiPaymentId: payment.id },
      update: {},
      create: {
        schoolId,
        plan,
        cycle,
        amount,
        studentCount: billing.studentCount,
        upiPaymentId: payment.id,
        createdById: auth.session.user.id,
      },
    });

    return NextResponse.json({ payment, plan, cycle }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (e: unknown) {
    logger.error("Billing checkout:", e);
    const status = (e as { status?: number })?.status;
    const code = (e as { code?: string })?.code;
    if (code === "NO_FREE_AMOUNT" || code === "TOO_MANY_OPEN") {
      return NextResponse.json({ message: "Too many payments are open right now. Please try again in a few minutes." }, { status: status || 429 });
    }
    return NextResponse.json({ message: "Could not start the payment. Please try again." }, { status: 500 });
  }
}
