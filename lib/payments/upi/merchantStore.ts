import { Pool } from "pg";
import { UpiError, type Alert, type Payment, type Store } from "codemode-upi-pay";

/**
 * codemode-upi-pay store scoped to one merchant.
 *
 * The library's own PostgresStore assumes a single merchant: one inbox cursor and one pool of
 * bank alerts. Here every school collects into its own account, so each UPI client gets a store
 * bound to a `merchant` key and every query carries it. The SQL (upi_m_* functions, created by
 * migration 20261116120000_saas_trial_subscription) is the library's with that one extra column.
 *
 * The merchant key is the Gmail inbox, not the school: two schools of one trust that share an
 * inbox share one alert pool and one set of unique amounts, so a single credit can't confirm a
 * payment in each of them.
 */

declare global {
  var __upiPool: Pool | undefined;
}

/**
 * DATABASE_URL (transaction pooler, 6543) before DIRECT_URL (session pooler, 5432): checkouts poll every
 * few seconds, and the session pooler allows only ~15 clients in total (docs/DEPLOY.md section 9). Every
 * store call is a single statement, so transaction pooling is safe.
 */
export function upiDatabaseUrl(): string | null {
  return process.env.UPI_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim() || process.env.DIRECT_URL?.trim() || null;
}

function pool(): Pool {
  if (globalThis.__upiPool) return globalThis.__upiPool;
  const raw = upiDatabaseUrl();
  if (!raw) throw new Error("No database URL for the UPI store");
  const url = new URL(raw);
  // Prisma-only query params (pgbouncer, connection_limit, ...) mean nothing to node-postgres.
  url.search = "";
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  globalThis.__upiPool = new Pool({
    connectionString: url.toString(),
    ssl: local ? undefined : { rejectUnauthorized: false },
    max: 3,
    idleTimeoutMillis: 10_000,
  });
  return globalThis.__upiPool;
}

/** Messages for the exceptions the SQL raises (same codes as the library's). */
const ERRORS: Record<string, [string, number]> = {
  BAD_AMOUNT: ["Amount must be at least ₹1, with at most 2 decimals.", 400],
  NO_FREE_AMOUNT: ["Too many payments for this amount are open right now. Try again in a few minutes.", 429],
  TOO_MANY_OPEN: ["Too many open payments for this order. Finish or wait for one to expire.", 429],
  NOT_FOUND: ["Payment not found.", 404],
  TOO_MANY_TRIES: ["Too many UTR attempts for this payment.", 429],
};

// The library's typings declare the class without its (code, message, status) constructor.
const UpiErrorCtor = UpiError as unknown as new (code: string, message: string, status: number) => Error;

type Row = Record<string, unknown>;
const iso = (v: unknown): string | null => (v == null ? null : new Date(v as string).toISOString());
const num = (v: unknown): number | null => (v == null ? null : Math.round(Number(v) * 100) / 100);

function toPayment(r: Row | undefined): Payment | null {
  if (!r || r.id == null) return null;
  return {
    id: String(r.id),
    amount: num(r.amount)!,
    payAmount: num(r.pay_amount)!,
    ref: String(r.ref),
    status: r.status as Payment["status"],
    orderId: (r.order_id as string) ?? null,
    customer: (r.customer as string) ?? null,
    note: (r.note as string) ?? null,
    metadata: typeof r.metadata === "string" ? JSON.parse(r.metadata) : ((r.metadata as Record<string, unknown>) ?? {}),
    createdAt: iso(r.created_at)!,
    expiresAt: iso(r.expires_at)!,
    paidAt: iso(r.paid_at),
    paidAmount: num(r.paid_amount),
    utr: (r.utr as string) ?? null,
    bank: (r.bank as string) ?? null,
    payer: (r.payer as string) ?? null,
    matchedBy: (r.matched_by as Payment["matchedBy"]) ?? null,
    utrTries: Number(r.utr_tries) || 0,
  };
}

export class MerchantPostgresStore implements Store {
  constructor(private readonly merchant: string) {
    if (!merchant) throw new Error("MerchantPostgresStore needs a merchant key");
  }

  private async q(text: string, params: unknown[]): Promise<Row[]> {
    try {
      return (await pool().query(text, params)).rows as Row[];
    } catch (e) {
      const message = String((e as Error)?.message ?? "");
      const code = Object.keys(ERRORS).find((k) => message.includes(k));
      if (code) throw new UpiErrorCtor(code, ERRORS[code][0], ERRORS[code][1]);
      throw e;
    }
  }

  async createPayment(i: Parameters<Store["createPayment"]>[0]): Promise<Payment> {
    const rows = await this.q("select * from upi_m_create_payment($1, $2, $3, $4, $5, $6, $7, $8, $9)", [
      this.merchant, i.id, i.amount, i.ref, i.minutes, i.orderId || null, i.customer || null, i.note || null,
      JSON.stringify(i.metadata || {}),
    ]);
    return toPayment(rows[0])!;
  }

  async getPayment(id: string): Promise<Payment | null> {
    return toPayment((await this.q("select * from upi_payments where id = $1 and merchant = $2", [String(id), this.merchant]))[0]);
  }

  async listPayments(opts?: { status?: string | null; orderId?: string | null; limit?: number }): Promise<Payment[]> {
    const rows = await this.q(
      "select * from upi_payments where merchant = $1 and ($2::text is null or status = $2) and ($3::text is null or order_id = $3) order by created_at desc limit $4",
      [this.merchant, opts?.status || null, opts?.orderId || null, Math.min(opts?.limit || 50, 500)]
    );
    return rows.map((r) => toPayment(r)!);
  }

  async ingestAlerts(alerts: Alert[]): Promise<Payment[]> {
    const list = (alerts || []).map((a) => ({
      utr: a.utr, amount: Number(a.amount).toFixed(2), bank: a.bank || "", payer: a.payer || "", ref: a.ref || "", receivedAt: a.receivedAt,
    }));
    return (await this.q("select * from upi_m_ingest_alerts($1, $2::jsonb)", [this.merchant, JSON.stringify(list)])).map((r) => toPayment(r)!);
  }

  async matchAlerts(): Promise<Payment[]> {
    return (await this.q("select * from upi_m_match_alerts($1)", [this.merchant])).map((r) => toPayment(r)!);
  }

  async claimUtr(id: string, utr: string) {
    const rows = await this.q("select upi_m_claim_utr($1, $2, $3) as r", [this.merchant, String(id), utr]);
    let r = rows[0].r as { result: "paid" | "underpaid" | "not_found" | "used"; settled: boolean } | string;
    if (typeof r === "string") r = JSON.parse(r) as { result: "paid" | "underpaid" | "not_found" | "used"; settled: boolean };
    return { result: r.result, settled: Boolean(r.settled), payment: (await this.getPayment(id))! };
  }

  async claimSync(minSeconds: number): Promise<{ lastUid: number; uidValidity: number } | null> {
    const r = (await this.q("select * from upi_m_claim_sync($1, $2)", [this.merchant, minSeconds]))[0];
    return r ? { lastUid: Number(r.last_uid), uidValidity: Number(r.uid_validity) } : null;
  }

  async finishSync(r: { lastUid: number | null; uidValidity: number | null; error: string | null }): Promise<void> {
    await this.q("select upi_m_finish_sync($1, $2, $3, $4)", [this.merchant, r.lastUid ?? null, r.uidValidity ?? null, r.error || null]);
  }

  async syncStatus() {
    const r = (await this.q("select last_run, last_ok, last_error from upi_sync where merchant = $1", [this.merchant]))[0] || {};
    const lastRun = iso(r.last_run);
    return { lastRun: lastRun && lastRun.startsWith("1970") ? null : lastRun, lastOk: iso(r.last_ok), lastError: (r.last_error as string) || null };
  }

  async unmatchedAlerts(limit?: number) {
    const rows = await this.q("select * from upi_alerts where merchant = $1 and payment_id is null order by received_at desc limit $2", [this.merchant, limit || 50]);
    return rows.map((a) => ({
      utr: String(a.utr), amount: num(a.amount)!, bank: (a.bank as string) ?? undefined, payer: (a.payer as string) ?? undefined,
      ref: (a.ref as string) ?? undefined, receivedAt: iso(a.received_at)!, paymentId: null as null,
    }));
  }
}
