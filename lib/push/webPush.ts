import webpush from "web-push";
// Owner connection: PushSubscription is user-scoped (not school data) and has RLS with no policy.
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { notificationUrl } from "./notificationLinks";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? process.env.VAPID_PUBLIC_KEY ?? "";
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? "";
// A contact for the push services (required by the protocol): mailto: or https: URL.
const SUBJECT = process.env.VAPID_SUBJECT ?? "mailto:support@example.com";

let configured: boolean | null = null;

/** True when VAPID keys are set; push is silently skipped otherwise (in-app alerts still work). */
export function isWebPushConfigured(): boolean {
  if (configured !== null) return configured;
  configured = Boolean(PUBLIC_KEY && PRIVATE_KEY);
  if (configured) {
    try {
      webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
    } catch (e) {
      logger.error("web_push_vapid_invalid", e instanceof Error ? e.message : e);
      configured = false;
    }
  }
  return configured;
}

export function webPushPublicKey(): string | null {
  return isWebPushConfigured() ? PUBLIC_KEY : null;
}

export type PushPayload = { title: string; body: string; type: string };

/**
 * Send a push to every device the given users subscribed. Never throws — notifications are saved
 * in the database regardless, and the bell / in-app alerts pick them up.
 * Subscriptions the push service reports as gone (404/410) are deleted.
 */
export async function sendPushToUsers(userIds: string[], payload: PushPayload): Promise<void> {
  if (userIds.length === 0 || !isWebPushConfigured()) return;
  try {
    const subs = await prisma.pushSubscription.findMany({
      where: { userId: { in: [...new Set(userIds)] } },
      select: { id: true, endpoint: true, p256dh: true, auth: true, user: { select: { role: true } } },
    });
    if (subs.length === 0) return;

    const gone: string[] = [];
    const used: string[] = [];
    await Promise.all(
      subs.map(async (s) => {
        const body = JSON.stringify({
          title: payload.title,
          body: payload.body.length > 240 ? `${payload.body.slice(0, 237)}…` : payload.body,
          url: notificationUrl(s.user?.role, payload.type),
          // Same tag for the same message, so an in-app and a push copy collapse into one.
          tag: `${payload.type}:${payload.title}`.slice(0, 120),
        });
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 60 * 60 * 24 });
          used.push(s.id);
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) gone.push(s.id);
          else logger.warn("web_push_send_failed", { status, message: (e as Error).message });
        }
      })
    );
    if (gone.length) await prisma.pushSubscription.deleteMany({ where: { id: { in: gone } } });
    if (used.length) await prisma.pushSubscription.updateMany({ where: { id: { in: used } }, data: { lastUsedAt: new Date() } });
  } catch (e) {
    logger.error("web_push_batch_failed", e instanceof Error ? e.message : e);
  }
}
