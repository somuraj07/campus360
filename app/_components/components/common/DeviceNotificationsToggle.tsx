"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing, Smartphone } from "lucide-react";
import {
  deviceNotificationState,
  disableDevicePush,
  enableDeviceNotifications,
  type DeviceNotificationState,
} from "@/lib/push/clientPush";

/** "Notify me on this device" switch for the notifications panel. */
export function DeviceNotificationsToggle() {
  const [state, setState] = useState<DeviceNotificationState>("unsupported");
  const [busy, setBusy] = useState(false);
  useEffect(() => setState(deviceNotificationState()), []);

  if (state === "unsupported") {
    return (
      <p className="flex items-start gap-2 text-xs text-fg-subtle">
        <Smartphone size={14} className="mt-0.5 shrink-0" />
        This browser can&apos;t show device notifications. On iPhone, add this site to your Home Screen first.
      </p>
    );
  }
  if (state === "denied") {
    return (
      <p className="flex items-start gap-2 text-xs text-fg-subtle">
        <BellOff size={14} className="mt-0.5 shrink-0" />
        Notifications are blocked for this site. Allow them in your browser&apos;s site settings to get alerts.
      </p>
    );
  }
  const on = state === "granted";
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-sm text-fg">
        <BellRing size={16} className="text-primary" />
        Notify me on this device
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            if (on) {
              await disableDevicePush();
              // Permission stays granted (only the browser can revoke it); push to this device stops.
              setState("default");
            } else {
              setState(await enableDeviceNotifications());
            }
          } finally {
            setBusy(false);
          }
        }}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${on ? "bg-primary" : "bg-elev-3"}`}
      >
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : "translate-x-0.5"}`} />
      </button>
    </div>
  );
}
