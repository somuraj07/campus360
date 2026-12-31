import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { reconcilePendingSubscriptionPayments } from "@/lib/billing/subscription";
import { upiConfigProblem } from "@/lib/billing/upiPay";
import { reconcilePendingPayments } from "@/lib/payments/reconcilePendingPayments";

function isAuthorized(req: Request): boolean {
  // Bearer-only, same as the other cron routes.
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return (req.headers.get("authorization") || "") === `Bearer ${secret}`;
}

/**
 * GET /api/cron/upi-sync — reads the bank-alert inboxes and applies any payment that has arrived:
 * school plans (platform account) and fee / workshop / parent-subscription payments (each
 * school's own account, or the platform's). The checkout dialog does the same while it is open;
 * this covers a closed tab. The two halves are independent: one failing doesn't stop the other.
 */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  let plans: unknown;
  const problem = upiConfigProblem();
  if (problem) {
    plans = { skipped: true, reason: problem };
  } else {
    try {
      plans = await reconcilePendingSubscriptionPayments();
    } catch (error: unknown) {
      logger.error("UPI sync cron error (school plans):", error);
      plans = { error: true };
    }
  }

  let payments: unknown;
  try {
    payments = await reconcilePendingPayments();
  } catch (error: unknown) {
    logger.error("UPI sync cron error (fee payments):", error);
    payments = { error: true };
  }

  const failed = [plans, payments].some((r) => (r as { error?: boolean }).error === true);
  return NextResponse.json({ plans, payments }, { status: failed ? 500 : 200 });
}

export const maxDuration = 60;
