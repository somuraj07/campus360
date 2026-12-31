"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Clock } from "lucide-react";
import { daysLeft, isAccessOver } from "@/lib/billing/access";
import { ROUTES } from "../../constants/routes";

/** Start reminding the School Admin this many days before the trial/plan ends. */
const REMIND_DAYS = 7;

/**
 * School plan in the app shell (session `accessEndsAt`, see lib/billing/access.ts):
 *  - the moment access ends, an open tab moves to the subscription page (middleware.ts already
 *    blocks the next navigation or API call; this covers a tab that is just sitting open);
 *  - in the last week, the School Admin sees a slim reminder with a link to the plans.
 */
export default function PlanAccessBar() {
  const { data: session } = useSession();
  const endsAt = session?.user?.accessEndsAt;
  const role = session?.user?.role;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (typeof endsAt !== "number" || role === "SUPERADMIN") return;
    const go = () => window.location.replace(ROUTES.SUBSCRIPTION);
    if (isAccessOver(endsAt)) {
      go();
      return;
    }
    // setTimeout can't hold more than ~24 days; a longer wait is re-armed when the session refreshes.
    const lock = setTimeout(go, Math.min(endsAt - Date.now(), 2_000_000_000));
    const tick = setInterval(() => setNow(Date.now()), 60 * 60 * 1000);
    return () => {
      clearTimeout(lock);
      clearInterval(tick);
    };
  }, [endsAt, role]);

  if (typeof endsAt !== "number" || role !== "SCHOOLADMIN") return null;
  const days = daysLeft(endsAt, now);
  if (days > REMIND_DAYS || isAccessOver(endsAt, now)) return null;
  const trial = session?.user?.planStatus === "TRIAL";

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-line bg-accent/15 px-4 py-2 text-[13px] text-fg">
      <span className="inline-flex items-center gap-1.5">
        <Clock size={14} className="text-accent-fg" />
        {trial ? "Free trial" : "Your plan"} ends {days <= 1 ? "today" : `in ${days} days`}.
      </span>
      <Link href={ROUTES.SUBSCRIPTION} className="font-semibold text-primary underline-offset-2 hover:underline">
        {trial ? "Choose a plan" : "Renew now"}
      </Link>
    </div>
  );
}
