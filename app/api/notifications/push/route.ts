import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/tenant";
// Owner connection on purpose: PushSubscription is user-scoped (not school data); every query here is
// filtered by the signed-in user's id. RLS on the table has no policy, so app_tenant sees nothing.
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { webPushPublicKey } from "@/lib/push/webPush";

/** GET /api/notifications/push — the VAPID public key the browser needs to subscribe (null = push not set up). */
export async function GET() {
  const auth = await requireSession();
  if (!auth.ok) return NextResponse.json({ message: auth.message }, { status: auth.status });
  return NextResponse.json({ publicKey: webPushPublicKey() });
}

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2000).refine((u) => u.startsWith("https://"), "Push endpoint must be https"),
  keys: z.object({ p256dh: z.string().min(1).max(500), auth: z.string().min(1).max(200) }),
});

/** POST /api/notifications/push — save this device's push subscription for the signed-in user. */
export async function POST(req: Request) {
  const auth = await requireSession();
  if (!auth.ok) return NextResponse.json({ message: auth.message }, { status: auth.status });
  if (auth.session.user.role === "SUPERADMIN") {
    return NextResponse.json({ message: "Push notifications are for school portals" }, { status: 403 });
  }
  const parsed = subscriptionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Invalid push subscription" }, { status: 400 });

  try {
    const { endpoint, keys } = parsed.data;
    const userAgent = req.headers.get("user-agent")?.slice(0, 300) ?? null;
    // One row per device endpoint; if someone else signs in on the same browser, it moves to them.
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, p256dh: keys.p256dh, auth: keys.auth, userId: auth.session.user.id, userAgent },
      update: { p256dh: keys.p256dh, auth: keys.auth, userId: auth.session.user.id, userAgent, lastUsedAt: new Date() },
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    logger.error("push_subscribe_failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ message: "Couldn't turn on notifications for this device" }, { status: 500 });
  }
}

/** DELETE /api/notifications/push — forget this device (only if it belongs to the signed-in user). */
export async function DELETE(req: Request) {
  const auth = await requireSession();
  if (!auth.ok) return NextResponse.json({ message: auth.message }, { status: auth.status });
  const parsed = z.object({ endpoint: z.string().max(2000) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "endpoint is required" }, { status: 400 });
  try {
    await prisma.pushSubscription.deleteMany({ where: { endpoint: parsed.data.endpoint, userId: auth.session.user.id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    logger.error("push_unsubscribe_failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ message: "Couldn't turn off notifications" }, { status: 500 });
  }
}
