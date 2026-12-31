"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Bell, BellRing, X } from "lucide-react";
import { markNotificationRead } from "@/lib/api/notifications";
import { NOTIFICATION_TYPE_LABEL, notificationUrl } from "@/lib/push/notificationLinks";
import {
  deviceNotificationState,
  enableDeviceNotifications,
  showLocalNotification,
  syncPushSubscription,
} from "@/lib/push/clientPush";

type Item = { id: string; title: string; message: string; type: string; createdAt: string };

/** Window event carrying the latest unread count, so the header bell stays in sync. */
export const NOTIFICATIONS_UPDATED_EVENT = "campus360:notifications-updated";

const VISIBLE_POLL_MS = 20_000;
const HIDDEN_POLL_MS = 60_000;
const TOAST_MS = 8_000;
const PROMPT_DISMISSED_KEY = "campus360-notify-prompt-dismissed";

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

/**
 * Live notifications for every school portal: checks for new ones every 20s (60s in a background
 * tab, instantly on return), shows them as pop-ups in the app, as system notifications when the tab
 * isn't in view, and keeps the header bell in sync. Device push (browser closed) is handled by the
 * service worker; both use the same tag so a message never shows twice.
 */
export function NotificationCenter() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const role = session?.user?.role ?? null;
  const enabled = status === "authenticated" && role !== null && role !== "SUPERADMIN";

  const [toasts, setToasts] = useState<Item[]>([]);
  const [showPrompt, setShowPrompt] = useState(false);
  const sinceRef = useRef<string | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const open = useCallback(
    (item: Item) => {
      dismiss(item.id);
      void markNotificationRead(item.id).catch(() => undefined);
      router.push(notificationUrl(role, item.type));
    },
    [dismiss, role, router]
  );

  const check = useCallback(async () => {
    try {
      const qs = sinceRef.current ? `?since=${encodeURIComponent(sinceRef.current)}` : "";
      const res = await fetch(`/api/notifications/latest${qs}`, { credentials: "include", cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { notifications: Item[]; unreadCount: number; serverTime: string };
      window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT, { detail: { unreadCount: data.unreadCount } }));

      const fresh = (data.notifications ?? []).filter((n) => !seenRef.current.has(n.id));
      fresh.forEach((n) => seenRef.current.add(n.id));
      // Advance from the newest item we saw (or the server clock on the first call).
      sinceRef.current = fresh[0]?.createdAt ?? sinceRef.current ?? data.serverTime;

      if (fresh.length === 0) return;
      const newestFirst = fresh.slice(0, 3);
      setToasts((t) => [...newestFirst, ...t].slice(0, 3));
      if (document.visibilityState === "hidden") {
        for (const n of newestFirst) {
          void showLocalNotification(n.title, n.message, notificationUrl(role, n.type), `${n.type}:${n.title}`.slice(0, 120));
        }
      }
    } catch {
      /* offline / transient — try again next tick */
    }
  }, [role]);

  // Polling loop that slows down in background tabs and catches up instantly on return.
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const schedule = () => {
      if (cancelled) return;
      // Returning to the tab while a check is still running would otherwise start a second loop.
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(
        async () => {
          await check();
          schedule();
        },
        document.visibilityState === "visible" ? VISIBLE_POLL_MS : HIDDEN_POLL_MS
      );
    };
    void check().then(schedule);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (timerRef.current) clearTimeout(timerRef.current);
      void check().then(schedule);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, check]);

  // Keep this device's push subscription fresh, and offer to turn notifications on once.
  useEffect(() => {
    if (!enabled) return;
    const state = deviceNotificationState();
    if (state === "granted") void syncPushSubscription();
    else if (state === "default" && !safeGet(PROMPT_DISMISSED_KEY)) {
      const t = setTimeout(() => setShowPrompt(true), 4000);
      return () => clearTimeout(t);
    }
  }, [enabled]);

  // Auto-dismiss each toast.
  useEffect(() => {
    if (toasts.length === 0) return;
    const t = setTimeout(() => setToasts((all) => all.slice(0, -1)), TOAST_MS);
    return () => clearTimeout(t);
  }, [toasts]);

  if (!enabled) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex flex-col items-stretch gap-2 p-3 sm:inset-x-auto sm:right-4 sm:top-4 sm:w-[380px] sm:p-0"
    >
      {showPrompt ? (
        <div className="pointer-events-auto rounded-2xl border border-line bg-surface p-4 shadow-pop">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <BellRing size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-fg">Get notified on this device?</p>
              <p className="mt-0.5 text-xs text-fg-subtle">Fees, leave, marks, circulars and more — even when this tab is closed.</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setShowPrompt(false);
                    safeSet(PROMPT_DISMISSED_KEY, "1");
                    await enableDeviceNotifications();
                  }}
                  className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-on-primary hover:bg-primary-hover"
                >
                  Turn on
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPrompt(false);
                    safeSet(PROMPT_DISMISSED_KEY, "1");
                  }}
                  className="inline-flex h-8 items-center rounded-lg px-3 text-xs font-medium text-fg-muted hover:bg-elev-2"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {toasts.map((n) => (
        <div
          key={n.id}
          role="status"
          className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-pop"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Bell size={16} />
          </span>
          <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-accent-fg">
              {NOTIFICATION_TYPE_LABEL[n.type] ?? "Notification"}
            </span>
            <span className="mt-0.5 block text-sm font-semibold text-fg">{n.title}</span>
            <span className="mt-0.5 line-clamp-2 block text-xs text-fg-muted">{n.message}</span>
          </button>
          <button
            type="button"
            onClick={() => dismiss(n.id)}
            aria-label="Dismiss"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-fg-subtle hover:bg-elev-2 hover:text-fg"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
