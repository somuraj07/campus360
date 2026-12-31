import { signOut } from "next-auth/react";
import { disableDevicePush } from "@/lib/push/clientPush";

const PUSH_CLEANUP_TIMEOUT_MS = 2000;

/**
 * Sign out and stop push notifications on this device first (that call needs the session), so a
 * shared phone or computer doesn't keep showing the previous person's fees, marks and leave.
 * Signing in again re-subscribes the device. A slow or failed cleanup never blocks signing out.
 */
export async function signOutOfDevice(options: { callbackUrl?: string; redirect?: boolean } = {}): Promise<void> {
  await Promise.race([
    disableDevicePush().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, PUSH_CLEANUP_TIMEOUT_MS)),
  ]);
  if (options.redirect === false) await signOut({ redirect: false });
  else await signOut({ callbackUrl: options.callbackUrl });
}
