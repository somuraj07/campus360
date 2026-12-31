import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";

const bodySchema = z.object({ action: z.enum(["reject-request", "revoke-key"]) });

/**
 * PATCH /api/superadmin/trials/:id
 *   { action: "reject-request" }  :id is a TrialRequest
 *   { action: "revoke-key" }      :id is a TrialKey that hasn't been used yet
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    if (session.user.role !== "SUPERADMIN") return NextResponse.json({ message: "Forbidden" }, { status: 403 });

    const { id } = await ctx.params;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: "Invalid request" }, { status: 400 });

    if (parsed.data.action === "reject-request") {
      const r = await prisma.trialRequest.updateMany({ where: { id, status: "PENDING" }, data: { status: "REJECTED" } });
      if (r.count !== 1) return NextResponse.json({ message: "Request not found or already handled" }, { status: 404 });
    } else {
      const r = await prisma.trialKey.updateMany({ where: { id, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      if (r.count !== 1) return NextResponse.json({ message: "Key not found or already used" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    logger.error("Superadmin trial action:", e);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
