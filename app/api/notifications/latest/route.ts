import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import { tenantDb as prisma } from "@/lib/db/tenantContext";
import { logger } from "@/lib/logger";

/**
 * GET /api/notifications/latest?since=<ISO date>
 * The signed-in user's notifications created after `since` (newest first, max 10) plus the unread
 * count. Deliberately uncached and tiny — the portals poll it to show new notifications as they arrive.
 * Without `since` it only returns the unread count and the server time to start from.
 */
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    const userId = session.user.id;
    const sinceRaw = new URL(req.url).searchParams.get("since");
    const since = sinceRaw ? new Date(sinceRaw) : null;
    const validSince = since && !Number.isNaN(since.getTime()) ? since : null;

    const [items, unreadCount] = await Promise.all([
      validSince
        ? prisma.notification.findMany({
            where: { userId, createdAt: { gt: validSince } },
            orderBy: { createdAt: "desc" },
            take: 10,
            select: { id: true, title: true, message: true, type: true, isRead: true, createdAt: true },
          })
        : Promise.resolve([]),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return NextResponse.json(
      { notifications: items, unreadCount, serverTime: new Date().toISOString() },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (e) {
    logger.error("notifications_latest_failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
