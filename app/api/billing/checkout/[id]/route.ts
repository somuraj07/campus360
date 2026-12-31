import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { requireSchoolId, requireSession } from "@/lib/auth/tenant";
import { settleSubscriptionPayment } from "@/lib/billing/subscription";
import { getUpiPay, upiTestMode } from "@/lib/billing/upiPay";

// Owner connection: platform billing tables (RLS, no policy); must work while the school is locked.

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** The checkout row must belong to the caller's school: a payment id from another school is a 404. */
async function authorize(id: string) {
  const auth = await requireSession();
  if (!auth.ok) return { error: NextResponse.json({ message: auth.message }, { status: auth.status }) };
  if (auth.session.user.role !== "SCHOOLADMIN") {
    return { error: NextResponse.json({ message: "Forbidden" }, { status: 403 }) };
  }
  const tenant = await requireSchoolId(auth.session);
  if (!tenant.ok) return { error: NextResponse.json({ message: tenant.message }, { status: tenant.status }) };
  const row = await prisma.schoolSubscriptionPayment.findFirst({
    where: { upiPaymentId: id, schoolId: tenant.schoolId },
    select: { id: true },
  });
  if (!row) return { error: NextResponse.json({ message: "Payment not found" }, { status: 404 }) };
  return { schoolId: tenant.schoolId };
}

const noStore = { "Cache-Control": "private, no-store" };

/**
 * GET /api/billing/checkout/:id — polled by the checkout dialog. Reads the bank-alert inbox
 * (throttled inside the library) and, once the credit is seen, activates the plan.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const authz = await authorize(id);
    if (authz.error) return authz.error;

    const upi = getUpiPay();
    const payment = await upi.getPayment(id);
    if (!payment) return NextResponse.json({ message: "Payment not found" }, { status: 404 });
    if (payment.status === "paid" || payment.status === "underpaid") await settleSubscriptionPayment(payment);

    return NextResponse.json({ payment: await upi.toPublic(payment, false) }, { headers: noStore });
  } catch (e: unknown) {
    logger.error("Billing checkout status:", e);
    return NextResponse.json({ message: "Could not check the payment. Please try again." }, { status: 500 });
  }
}

const postSchema = z.object({ action: z.enum(["utr", "simulate"]), utr: z.string().optional() });

/**
 * POST /api/billing/checkout/:id
 *   { action: "utr", utr }  "I've paid": the 12-digit UTR from the UPI app. Only settles if a genuine
 *                           bank alert with that UTR arrived and wasn't used (5 tries per payment).
 *   { action: "simulate" }  UPI_TEST_MODE only (never in production): pretend the money arrived.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const authz = await authorize(id);
    if (authz.error) return authz.error;

    const parsed = postSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: "Invalid request" }, { status: 400 });
    const upi = getUpiPay();

    if (parsed.data.action === "simulate") {
      if (!upiTestMode()) return NextResponse.json({ message: "Not available" }, { status: 403 });
      const payment = await upi.simulatePayment(id);
      await settleSubscriptionPayment(payment);
      return NextResponse.json({ result: payment.status, payment: await upi.toPublic(payment, false) }, { headers: noStore });
    }

    const claim = await upi.claimUtr(id, parsed.data.utr ?? "");
    if (claim.payment.status === "paid" || claim.payment.status === "underpaid") await settleSubscriptionPayment(claim.payment);
    return NextResponse.json(
      { result: claim.result, triesLeft: claim.triesLeft, payment: await upi.toPublic(claim.payment, false) },
      { headers: noStore }
    );
  } catch (e: unknown) {
    const code = (e as { code?: string })?.code;
    if (code === "BAD_UTR") return NextResponse.json({ message: "The UTR is the 12-digit number shown in your UPI app after paying." }, { status: 400 });
    if (code === "TOO_MANY_TRIES") return NextResponse.json({ message: "Too many tries. Please contact support with your UTR." }, { status: 429 });
    logger.error("Billing checkout action:", e);
    return NextResponse.json({ message: "Could not check the payment. Please try again." }, { status: 500 });
  }
}
