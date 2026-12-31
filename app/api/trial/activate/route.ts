import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";
import { hashTrialKey, trialKeyState } from "@/lib/billing/trialKeys";

// Owner connection: public sign-up, the tenant is created here (same case as superadmin/schools/create).

const bodySchema = z.object({
  key: z.string().trim().min(8).max(40),
  schoolName: z.string().trim().min(2).max(120),
  adminName: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(8).max(100),
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,16}$/).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional(),
});

function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

const KEY_MESSAGES: Record<string, string> = {
  USED: "This trial key has already been used.",
  REVOKED: "This trial key is no longer valid.",
  EXPIRED: "This trial key has expired. Please ask for a new one.",
};

/**
 * POST /api/trial/activate — redeem a trial key: creates the school and its admin login with a
 * free trial. A key works once; guessing is bounded by the per-IP limit below.
 */
export async function POST(req: Request) {
  try {
    const limited = await rateLimit(rateLimitKey("trial-activate", clientIp(req)), 10, 15 * 60);
    if (!limited.allowed) {
      return NextResponse.json({ message: "Too many attempts. Please try again in a few minutes." }, { status: 429 });
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      const message =
        field === "password"
          ? "Password must be at least 8 characters."
          : field === "email"
            ? "Please enter a valid email address."
            : field === "key"
              ? "Please enter your trial key."
              : "Please fill in every field.";
      return NextResponse.json({ message }, { status: 400 });
    }
    const data = parsed.data;

    const key = await prisma.trialKey.findUnique({ where: { keyHash: hashTrialKey(data.key) } });
    if (!key) return NextResponse.json({ message: "That trial key isn't right. Please check it and try again." }, { status: 400 });
    const state = trialKeyState(key);
    if (state !== "UNUSED") return NextResponse.json({ message: KEY_MESSAGES[state] }, { status: 400 });

    const existingUser = await prisma.user.findFirst({ where: { email: data.email }, select: { id: true } });
    if (existingUser) {
      return NextResponse.json({ message: "An account with this email already exists. Please sign in instead." }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const trialEndsAt = new Date(Date.now() + key.trialDays * 86_400_000);

    const result = await prisma.$transaction(async (tx) => {
      // Claim the key first: two people redeeming the same key at once can't both get a school.
      const claimed = await tx.trialKey.updateMany({
        where: { id: key.id, usedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) return null;

      const user = await tx.user.create({
        data: {
          name: data.adminName,
          email: data.email,
          password: hashedPassword,
          role: "SCHOOLADMIN",
          allowedFeatures: [],
          mobile: data.phone || null,
        },
        select: { id: true },
      });
      const school = await tx.school.create({
        data: {
          name: data.schoolName,
          address: data.city || data.schoolName,
          location: data.city || "",
          admins: { connect: { id: user.id } },
          // Billed per school (lib/billing): parents never see the per-parent subscription paywall.
          billingMode: "SCHOOL_PAID",
          planStatus: "TRIAL",
          trialEndsAt,
        },
        select: { id: true },
      });
      await tx.user.update({ where: { id: user.id }, data: { schoolId: school.id } });
      await tx.trialKey.update({ where: { id: key.id }, data: { schoolId: school.id } });
      if (key.requestId) {
        await tx.trialRequest.updateMany({ where: { id: key.requestId }, data: { status: "APPROVED" } });
      }
      return { schoolId: school.id };
    });

    if (!result) return NextResponse.json({ message: KEY_MESSAGES.USED }, { status: 400 });

    return NextResponse.json({ ok: true, trialEndsAt: trialEndsAt.toISOString(), trialDays: key.trialDays }, { status: 201 });
  } catch (e: unknown) {
    logger.error("Trial activate:", e);
    const code = (e as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json({ message: "An account with this email already exists. Please sign in instead." }, { status: 400 });
    }
    return NextResponse.json({ message: "Could not start your trial. Please try again." }, { status: 500 });
  }
}
