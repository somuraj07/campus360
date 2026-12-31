import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { accessEndsAtMs, accessState } from "@/lib/billing/access";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("extend"), days: z.number().int().min(1).max(366) }),
  z.object({ action: z.literal("exempt") }),
  z.object({ action: z.literal("start-trial"), days: z.number().int().min(1).max(90) }),
]);

/**
 * PATCH /api/superadmin/schools/:id/access — manual overrides for a school's plan.
 *   extend       add days to the trial / paid period (from today if it already ended)
 *   exempt       stop enforcing billing for this school (planStatus LEGACY)
 *   start-trial  put a school on a trial that ends in `days` (also how billing is switched on
 *                for a school that predates plans)
 * A signed-in user picks the change up on their next session refresh (within ~5 minutes).
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    if (session.user.role !== "SUPERADMIN") return NextResponse.json({ message: "Forbidden" }, { status: 403 });

    const { id } = await ctx.params;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: "Invalid request" }, { status: 400 });
    const body = parsed.data;

    const school = await prisma.school.findUnique({
      where: { id },
      select: { planStatus: true, trialEndsAt: true, subscriptionEndsAt: true },
    });
    if (!school) return NextResponse.json({ message: "School not found" }, { status: 404 });

    const select = { planStatus: true, trialEndsAt: true, subscriptionEndsAt: true } as const;
    let updated;
    if (body.action === "exempt") {
      updated = await prisma.school.update({ where: { id }, data: { planStatus: "LEGACY" }, select });
    } else if (body.action === "start-trial") {
      updated = await prisma.school.update({
        where: { id },
        data: { planStatus: "TRIAL", trialEndsAt: new Date(Date.now() + body.days * 86_400_000) },
        select,
      });
    } else {
      if (school.planStatus !== "TRIAL" && school.planStatus !== "ACTIVE") {
        return NextResponse.json({ message: "This school isn't on a trial or plan. Start a trial instead." }, { status: 400 });
      }
      const from = Math.max(Date.now(), accessEndsAtMs(school) ?? 0);
      const end = new Date(from + body.days * 86_400_000);
      updated = await prisma.school.update({
        where: { id },
        data: school.planStatus === "TRIAL" ? { trialEndsAt: end } : { subscriptionEndsAt: end },
        select,
      });
    }

    return NextResponse.json({ state: accessState(updated), endsAt: accessEndsAtMs(updated) });
  } catch (e: unknown) {
    logger.error("Superadmin school access:", e);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
