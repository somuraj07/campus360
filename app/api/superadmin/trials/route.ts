import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { accessEndsAtMs, accessState } from "@/lib/billing/access";
import { TRIAL_DAYS } from "@/lib/billing/plans";
import { TRIAL_KEY_VALID_DAYS, generateTrialKey, hashTrialKey, trialKeyHint, trialKeyState } from "@/lib/billing/trialKeys";
import { appBaseUrl, escapeHtml, sendMail } from "@/lib/mail/sendMail";

async function requireSuperAdmin() {
  const session = await getServerSession(authOptions);
  if (!session) return { error: NextResponse.json({ message: "Unauthorized" }, { status: 401 }) };
  if (session.user.role !== "SUPERADMIN") return { error: NextResponse.json({ message: "Forbidden" }, { status: 403 }) };
  return { session };
}

/** GET /api/superadmin/trials — trial requests, issued keys, and every school on a trial or paid plan. */
export async function GET() {
  try {
    const auth = await requireSuperAdmin();
    if (auth.error) return auth.error;

    const [requests, keys, schools] = await Promise.all([
      prisma.trialRequest.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
      prisma.trialKey.findMany({
        orderBy: { createdAt: "desc" },
        take: 200,
        select: {
          id: true, keyHint: true, trialDays: true, note: true, requestId: true, expiresAt: true,
          revokedAt: true, usedAt: true, schoolId: true, createdAt: true,
          request: { select: { schoolName: true, email: true } },
        },
      }),
      prisma.school.findMany({
        where: { planStatus: { in: ["TRIAL", "ACTIVE"] } },
        orderBy: { createdAt: "desc" },
        take: 500,
        select: {
          id: true, name: true, planStatus: true, trialEndsAt: true, subscriptionPlan: true,
          subscriptionCycle: true, subscriptionEndsAt: true, createdAt: true,
          _count: { select: { students: true } },
        },
      }),
    ]);

    const schoolNames = new Map(schools.map((s) => [s.id, s.name]));
    return NextResponse.json(
      {
        requests,
        keys: keys.map((k) => ({
          id: k.id,
          keyHint: k.keyHint,
          trialDays: k.trialDays,
          note: k.note,
          requestId: k.requestId,
          forSchool: k.request?.schoolName ?? null,
          forEmail: k.request?.email ?? null,
          state: trialKeyState(k),
          expiresAt: k.expiresAt,
          usedAt: k.usedAt,
          usedBySchool: k.schoolId ? schoolNames.get(k.schoolId) ?? null : null,
          createdAt: k.createdAt,
        })),
        schools: schools.map((s) => ({
          id: s.id,
          name: s.name,
          state: accessState(s),
          endsAt: accessEndsAtMs(s),
          plan: s.subscriptionPlan,
          cycle: s.subscriptionCycle,
          students: s._count.students,
          createdAt: s.createdAt,
        })),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (e: unknown) {
    logger.error("Superadmin trials list:", e);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

const createSchema = z.object({
  requestId: z.string().optional(),
  trialDays: z.number().int().min(1).max(90).optional(),
  note: z.string().trim().max(200).optional(),
  emailKey: z.boolean().optional(),
});

/**
 * POST /api/superadmin/trials — create a trial key, either for a request (approves it and can
 * email the key to the requester) or standalone to hand over yourself.
 * The key is returned once here and never stored in readable form.
 */
export async function POST(req: Request) {
  try {
    const auth = await requireSuperAdmin();
    if (auth.error) return auth.error;

    const parsed = createSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ message: "Invalid request" }, { status: 400 });
    const { requestId, note, emailKey } = parsed.data;
    const trialDays = parsed.data.trialDays ?? TRIAL_DAYS;

    const request = requestId ? await prisma.trialRequest.findUnique({ where: { id: requestId } }) : null;
    if (requestId && !request) return NextResponse.json({ message: "Trial request not found" }, { status: 404 });

    const key = generateTrialKey();
    const expiresAt = new Date(Date.now() + TRIAL_KEY_VALID_DAYS * 86_400_000);
    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.trialKey.create({
        data: {
          keyHash: hashTrialKey(key),
          keyHint: trialKeyHint(key),
          trialDays,
          note: note || null,
          requestId: request?.id ?? null,
          expiresAt,
          createdById: auth.session.user.id,
        },
        select: { id: true },
      });
      if (request) await tx.trialRequest.update({ where: { id: request.id }, data: { status: "APPROVED" } });
      return row;
    });

    const activateUrl = `${appBaseUrl()}/trial?key=${encodeURIComponent(key)}`;
    let emailed = false;
    if (request && emailKey) {
      emailed = await sendMail({
        to: request.email,
        subject: `Your ${trialDays}-day free trial key`,
        text: `Hello ${request.contactName},\n\nYour free trial for ${request.schoolName} is approved.\n\nTrial key: ${key}\n\nStart here: ${activateUrl}\n\nThe key works once and must be used within ${TRIAL_KEY_VALID_DAYS} days. Your ${trialDays}-day trial starts when you use it.`,
        html: `<div style="font-family:sans-serif;font-size:14px;line-height:1.6"><p>Hello ${escapeHtml(request.contactName)},</p><p>Your free trial for <b>${escapeHtml(request.schoolName)}</b> is approved.</p><p style="font-size:20px;letter-spacing:1px"><b>${key}</b></p><p><a href="${activateUrl}">Start your trial</a></p><p style="color:#666">The key works once and must be used within ${TRIAL_KEY_VALID_DAYS} days. Your ${trialDays}-day trial starts when you use it.</p></div>`,
      });
    }

    return NextResponse.json({ id: created.id, key, activateUrl, trialDays, expiresAt, emailed, emailedTo: emailed ? request?.email : null }, { status: 201 });
  } catch (e: unknown) {
    logger.error("Superadmin create trial key:", e);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
