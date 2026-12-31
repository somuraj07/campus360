/**
 * Browser-side helpers for device notifications. Safe to import anywhere; every function checks for
 * browser support first.
 */

export type DeviceNotificationState =
  | "unsupported" // browser has no Notification API (or not a secure context)
  | "default" // not asked yet
  | "denied" // user blocked it — only the browser's site settings can undo that
  | "granted"; // allowed (push and/or while-open alerts)

export function deviceNotificationState(): DeviceNotificationState {
  if (typeof window === "undefined" || !("Notification" in window) || !window.isSecureContext) return "unsupported";
  return Notification.permission as DeviceNotificationState;
}

function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null;
  try {
    return (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
  } catch {
    return null;
  }
}

/**
 * Subscribe this device to server push if the server has push set up and permission is granted.
 * Returns true when a push subscription is saved on the server.
 */
export async function syncPushSubscription(): Promise<boolean> {
  if (deviceNotificationState() !== "granted") return false;
  const reg = await registration();
  if (!reg) return false;
  try {
    const keyRes = await fetch("/api/notifications/push", { credentials: "include", cache: "no-store" });
    const { publicKey } = (await keyRes.json().catch(() => ({}))) as { publicKey?: string | null };
    if (!keyRes.ok || !publicKey) return false;
    const existing = await reg.pushManager.getSubscription();
    const sub =
      existing ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      }));
    const res = await fetch("/api/notifications/push", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Ask for permission (must be called from a click/tap) and subscribe this device. */
export async function enableDeviceNotifications(): Promise<DeviceNotificationState> {
  if (deviceNotificationState() === "unsupported") return "unsupported";
  const result = (await Notification.requestPermission()) as DeviceNotificationState;
  if (result === "granted") await syncPushSubscription();
  return result;
}

/** Stop push on this device (permission itself can only be revoked in the browser's site settings). */
export async function disableDevicePush(): Promise<void> {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration("/").catch(() => undefined);
  const sub = await reg?.pushManager.getSubscription().catch(() => null);
  if (!sub) return;
  await fetch("/api/notifications/push", {
    method: "DELETE",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => undefined);
  await sub.unsubscribe().catch(() => undefined);
}

/** Show a system notification from the open tab (used when the tab is in the background). */
export async function showLocalNotification(title: string, body: string, url: string, tag: string): Promise<void> {
  if (deviceNotificationState() !== "granted") return;
  const reg = await registration();
  try {
    if (reg) await reg.showNotification(title, { body, icon: "/icon.png", badge: "/icon.png", tag, data: { url } });
    else new Notification(title, { body, icon: "/icon.png", tag });
  } catch {
    /* some browsers refuse while the page is hidden without a SW; the in-app toast still shows */
  }
}
