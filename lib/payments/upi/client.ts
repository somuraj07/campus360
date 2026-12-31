import crypto from "crypto";
import { createUpiPay, MemoryStore, type Store, type UpiPay } from "codemode-upi-pay";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { readMoreAlertWordings } from "@/lib/payments/upi/alertWording";
import { decryptSecret, UPI_ID_RE } from "@/lib/payments/upi/credentials";
import { MerchantPostgresStore, upiDatabaseUrl } from "@/lib/payments/upi/merchantStore";

/**
 * Online payments by UPI (codemode-upi-pay). The payer sends money straight to a UPI ID; the
 * payment is confirmed from the bank's credit-alert email in a Gmail inbox, read over IMAP.
 * No gateway account, no webhooks, and no refund API (refunds are sent from the bank app).
 *
 *   platform  the product owner's account (UPI_* env): school plans and parent subscriptions
 *   school    each school's own account (SchoolSettings.upi*): fees and workshops
 *
 * UPI_TEST_MODE=1 (ignored in production) keeps payments in memory, needs no bank or Gmail,
 * and enables "simulate payment".
 */

export type UpiAccount = { vpa: string; payeeName: string; gmailUser: string; appPassword: string };

readMoreAlertWordings();

declare global {
  var __upiClients: Map<string, UpiPay> | undefined;
}

export function upiTestMode(): boolean {
  return process.env.UPI_TEST_MODE === "1" && process.env.NODE_ENV !== "production";
}

/** The inbox is the merchant: alerts read from it can only settle payments created against it. */
export function merchantKey(account: Pick<UpiAccount, "gmailUser" | "vpa">): string {
  return (account.gmailUser || account.vpa).trim().toLowerCase();
}

const EXPIRES_IN_MINUTES = 15;
// The library's reference alphabet (no 0/O, 1/I): its alert matcher only recognises these characters.
const REF_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * codemode-upi-pay 1.0.0 tests "at most 2 decimals" with `Math.round(a * 100) !== a * 100`, which floating
 * point fails for about 1 in 8 valid amounts (₹1.10, ₹19.99), so those fees could not be paid online.
 * Only those amounts skip its check and go straight to the store, with the same fields it would send.
 */
function acceptPaiseAmounts(upi: UpiPay, store: Store, refPrefix: string): UpiPay {
  const createPayment = upi.createPayment.bind(upi);
  upi.createPayment = async (input) => {
    const amount = Math.round(input.amount * 100) / 100;
    const validButRejected =
      amount === input.amount && amount >= 1 && amount <= 1e7 && Math.round(amount * 100) !== amount * 100;
    if (!validButRejected) return createPayment(input);

    let ref = refPrefix;
    for (let i = 0; i < 8; i++) ref += REF_CHARS[crypto.randomInt(REF_CHARS.length)];
    const payment = await store.createPayment({
      id: `pay_${crypto.randomBytes(12).toString("hex")}`,
      amount,
      ref,
      minutes: EXPIRES_IN_MINUTES,
      orderId: input.orderId?.slice(0, 120) || null,
      customer: input.customer?.slice(0, 200) || null,
      note: input.note?.slice(0, 300) || null,
      metadata: input.metadata ?? {},
    });
    return upi.toPublic(payment, input.qr !== false);
  };
  return upi;
}

function clientFor(account: UpiAccount, refPrefix: string): UpiPay {
  const clients = (globalThis.__upiClients ??= new Map());
  const testMode = upiTestMode();
  // A changed UPI ID, name or password gets a fresh client; the store (and so the alert pool) follows the inbox.
  const cacheKey = crypto
    .createHash("sha256")
    .update([merchantKey(account), account.vpa, account.payeeName, account.appPassword, refPrefix, testMode].join("\n"))
    .digest("hex");
  const cached = clients.get(cacheKey);
  if (cached) return cached;

  const senders = process.env.UPI_ALERT_SENDERS?.split(",").map((s) => s.trim()).filter(Boolean);
  const store: Store = testMode ? new MemoryStore() : new MerchantPostgresStore(merchantKey(account));
  const upi = acceptPaiseAmounts(createUpiPay({
    vpa: account.vpa,
    payeeName: account.payeeName,
    gmail: testMode ? null : { user: account.gmailUser, appPassword: account.appPassword },
    store,
    expiresInMinutes: EXPIRES_IN_MINUTES,
    refPrefix,
    alertSenders: senders?.length ? senders : undefined,
    testMode,
    logger: {
      info: () => undefined,
      warn: (...a: unknown[]) => logger.warn("upi_pay", ...a.map(String)),
      error: (...a: unknown[]) => logger.error("upi_pay", ...a.map(String)),
    },
  }), store, refPrefix);
  clients.set(cacheKey, upi);
  return upi;
}

/* ───────────── platform account ───────────── */

/** Null when the platform account can take payments; otherwise what is missing. */
export function platformUpiProblem(): string | null {
  if (!process.env.UPI_ID?.trim()) return "UPI_ID is not set";
  if (!UPI_ID_RE.test(process.env.UPI_ID.trim())) return "UPI_ID is not a valid UPI ID";
  if (!process.env.UPI_PAYEE_NAME?.trim()) return "UPI_PAYEE_NAME is not set";
  if (upiTestMode()) return null;
  if (!process.env.UPI_GMAIL_USER?.trim() || !process.env.UPI_GMAIL_APP_PASSWORD?.trim()) {
    return "UPI_GMAIL_USER / UPI_GMAIL_APP_PASSWORD are not set";
  }
  if (!upiDatabaseUrl()) return "No database URL for the UPI store";
  return null;
}

/** Throws when the platform account isn't configured: check platformUpiProblem() first on user-facing paths. */
export function getPlatformUpi(): UpiPay {
  const problem = platformUpiProblem();
  if (problem) throw new Error(`UPI payments are not configured: ${problem}`);
  return clientFor(
    {
      vpa: process.env.UPI_ID!.trim(),
      payeeName: process.env.UPI_PAYEE_NAME!.trim(),
      gmailUser: process.env.UPI_GMAIL_USER?.trim() || "platform",
      appPassword: process.env.UPI_GMAIL_APP_PASSWORD?.trim() || "",
    },
    "SCH"
  );
}

/* ───────────── school accounts ───────────── */

export type SchoolUpi = { ok: true; upi: UpiPay } | { ok: false; reason: string };

/**
 * The school's own UPI client. Owner connection: called from the cron (no session) as well as
 * from tenant-scoped routes, always with a schoolId the caller already resolved.
 */
export async function getSchoolUpi(schoolId: string): Promise<SchoolUpi> {
  const settings = await prisma.schoolSettings.findUnique({
    where: { schoolId },
    select: { upiId: true, upiPayeeName: true, upiGmailUser: true, upiGmailAppPasswordEnc: true, school: { select: { name: true } } },
  });
  const vpa = settings?.upiId?.trim();
  if (!vpa || !UPI_ID_RE.test(vpa)) return { ok: false, reason: "The school hasn't set up online payments yet." };
  const payeeName = settings?.upiPayeeName?.trim() || settings?.school?.name || "School";

  if (upiTestMode()) {
    return { ok: true, upi: clientFor({ vpa, payeeName, gmailUser: `test:${schoolId}`, appPassword: "" }, "FEE") };
  }
  const gmailUser = settings?.upiGmailUser?.trim();
  const appPassword = decryptSecret(settings?.upiGmailAppPasswordEnc);
  if (!gmailUser || !appPassword) return { ok: false, reason: "The school hasn't finished setting up online payments." };
  if (!upiDatabaseUrl()) return { ok: false, reason: "Online payments are not available right now." };
  return { ok: true, upi: clientFor({ vpa, payeeName, gmailUser, appPassword }, "FEE") };
}
