import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { requireSession } from "@/lib/auth/tenant";
import { getSchoolBilling } from "@/lib/billing/subscription";
import { ANNUAL_MONTHS_CHARGED, PLANS, annualSaving, planCoversStudents, planForStudentCount, planPrice } from "@/lib/billing/plans";
import { upiConfigProblem, upiTestMode } from "@/lib/billing/upiPay";

// Owner connection: platform billing tables (RLS, no policy) and it must answer while the school
// is locked. Scoped to the session's own schoolId.

export const dynamic = "force-dynamic";

/**
 * GET /api/billing/status — the signed-in user's school plan. Everyone in the school can see the
 * state (so a locked teacher/parent gets an explanation); prices' purchase history is admin-only.
 */
export async function GET() {
  try {
    const auth = await requireSession();
    if (!auth.ok) return NextResponse.json({ message: auth.message }, { status: auth.status });
    const { role, schoolId } = auth.session.user;
    if (role === "SUPERADMIN" || !schoolId) {
      return NextResponse.json({ state: "LEGACY", endsAt: null, canManage: false }, { headers: { "Cache-Control": "private, no-store" } });
    }

    const billing = await getSchoolBilling(schoolId);
    if (!billing) return NextResponse.json({ message: "School not found" }, { status: 404 });
    const canManage = role === "SCHOOLADMIN";

    const payments = canManage
      ? await prisma.schoolSubscriptionPayment.findMany({
          where: { schoolId, status: { in: ["PAID", "UNDERPAID"] } },
          orderBy: { createdAt: "desc" },
          take: 24,
          select: { id: true, plan: true, cycle: true, amount: true, paidAmount: true, status: true, utr: true, paidAt: true, periodStart: true, periodEnd: true },
        })
      : [];

    return NextResponse.json(
      {
        state: billing.state,
        endsAt: billing.endsAt ? new Date(billing.endsAt).toISOString() : null,
        schoolName: billing.school.name,
        canManage,
        plan: billing.school.subscriptionPlan,
        cycle: billing.school.subscriptionCycle,
        studentCount: billing.studentCount,
        recommendedPlan: planForStudentCount(billing.studentCount).key,
        annualMonthsCharged: ANNUAL_MONTHS_CHARGED,
        plans: PLANS.map((p) => ({
          key: p.key,
          name: p.name,
          maxStudents: p.maxStudents,
          monthly: planPrice(p.key, "MONTHLY"),
          annual: planPrice(p.key, "ANNUAL"),
          annualSaving: annualSaving(p.key),
          available: planCoversStudents(p.key, billing.studentCount),
        })),
        paymentsReady: upiConfigProblem() === null,
        testMode: upiTestMode(),
        payments,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (e: unknown) {
    logger.error("Billing status:", e);
    return NextResponse.json({ message: "Could not load your plan. Please try again." }, { status: 500 });
  }
}
