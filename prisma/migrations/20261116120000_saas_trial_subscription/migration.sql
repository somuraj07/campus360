-- School-level SaaS plans: free trial by key, then a paid plan (lib/billing/*).
-- Safe to run more than once. Existing schools stay on planStatus = 'LEGACY' (billing not enforced).

ALTER TABLE "School" ADD COLUMN IF NOT EXISTS "planStatus" TEXT NOT NULL DEFAULT 'LEGACY';
ALTER TABLE "School" ADD COLUMN IF NOT EXISTS "trialEndsAt" TIMESTAMP(3);
ALTER TABLE "School" ADD COLUMN IF NOT EXISTS "subscriptionPlan" TEXT;
ALTER TABLE "School" ADD COLUMN IF NOT EXISTS "subscriptionCycle" TEXT;
ALTER TABLE "School" ADD COLUMN IF NOT EXISTS "subscriptionEndsAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "TrialRequest" (
  "id" TEXT NOT NULL,
  "schoolName" TEXT NOT NULL,
  "contactName" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "city" TEXT,
  "studentCount" INTEGER,
  "message" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TrialRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "TrialRequest_status_createdAt_idx" ON "TrialRequest"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "TrialRequest_email_idx" ON "TrialRequest"("email");

CREATE TABLE IF NOT EXISTS "TrialKey" (
  "id" TEXT NOT NULL,
  "keyHash" TEXT NOT NULL,
  "keyHint" TEXT NOT NULL,
  "trialDays" INTEGER NOT NULL DEFAULT 7,
  "note" TEXT,
  "requestId" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "usedAt" TIMESTAMP(3),
  "schoolId" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TrialKey_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "TrialKey_keyHash_key" ON "TrialKey"("keyHash");
CREATE INDEX IF NOT EXISTS "TrialKey_requestId_idx" ON "TrialKey"("requestId");
CREATE INDEX IF NOT EXISTS "TrialKey_createdAt_idx" ON "TrialKey"("createdAt");

CREATE TABLE IF NOT EXISTS "SchoolSubscriptionPayment" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "plan" TEXT NOT NULL,
  "cycle" TEXT NOT NULL,
  "amount" DOUBLE PRECISION NOT NULL,
  "studentCount" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "upiPaymentId" TEXT NOT NULL,
  "utr" TEXT,
  "paidAmount" DOUBLE PRECISION,
  "periodStart" TIMESTAMP(3),
  "periodEnd" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SchoolSubscriptionPayment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SchoolSubscriptionPayment_upiPaymentId_key" ON "SchoolSubscriptionPayment"("upiPaymentId");
CREATE INDEX IF NOT EXISTS "SchoolSubscriptionPayment_schoolId_createdAt_idx" ON "SchoolSubscriptionPayment"("schoolId", "createdAt");
CREATE INDEX IF NOT EXISTS "SchoolSubscriptionPayment_status_createdAt_idx" ON "SchoolSubscriptionPayment"("status", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrialKey_requestId_fkey') THEN
    ALTER TABLE "TrialKey"
      ADD CONSTRAINT "TrialKey_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "TrialRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SchoolSubscriptionPayment_schoolId_fkey') THEN
    ALTER TABLE "SchoolSubscriptionPayment"
      ADD CONSTRAINT "SchoolSubscriptionPayment_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

-- Platform billing data: RLS on, no policy, so the restricted app_tenant role sees nothing.
-- Only owner-connection routes (trial sign-up, Super Admin, /api/billing/*) touch these tables.
ALTER TABLE "TrialRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TrialKey" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolSubscriptionPayment" ENABLE ROW LEVEL SECURITY;

-- ─────────────────────────────────────────────────────────────────────────────
-- Online payments by UPI (codemode-upi-pay), replacing HyperPG.
-- ─────────────────────────────────────────────────────────────────────────────

-- Each school's own UPI collection account (fees and workshops land in the school's bank).
-- upiGmailAppPasswordEnc is AES-256-GCM ciphertext (lib/payments/upi/credentials.ts).
ALTER TABLE "SchoolSettings" ADD COLUMN IF NOT EXISTS "upiId" TEXT;
ALTER TABLE "SchoolSettings" ADD COLUMN IF NOT EXISTS "upiPayeeName" TEXT;
ALTER TABLE "SchoolSettings" ADD COLUMN IF NOT EXISTS "upiGmailUser" TEXT;
ALTER TABLE "SchoolSettings" ADD COLUMN IF NOT EXISTS "upiGmailAppPasswordEnc" TEXT;
-- "hyperpgMerchantId" / "hyperpgApiKey" are no longer read by the app. They are NOT dropped here:
-- migrations run before the new code is live (docs/DEPLOY.md section 5), and the old code still
-- selects them. Drop them in a later migration once this release is deployed.

ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "upiPaymentId" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "upiUtr" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "upiPayAmount" DOUBLE PRECISION;
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_upiPaymentId_key" ON "Payment"("upiPaymentId");
ALTER TABLE "Payment" ALTER COLUMN "gateway" SET DEFAULT 'UPI_ONLINE';

-- Store for lib/payments/upi/merchantStore.ts. This is codemode-upi-pay's sql/postgres.sql (v1.0.0)
-- with one change: every table and function is scoped by "merchant" (the Gmail inbox whose bank
-- alerts confirm the payments). The library's own store assumes a single merchant; here every
-- school has its own account, and one school's bank alert must never settle another school's
-- payment. The rules are otherwise identical:
--   unique amount per open payment (price + 1..99 paise), match by reference note then by unique amount,
--   alert window: 2 min before creation .. 30 min after expiry, UTR claims up to 48 h after expiry, 5 tries,
--   a UTR settles at most one payment.

create table if not exists upi_payments (
  id          text primary key,
  merchant    text not null,
  amount      numeric(14, 2) not null check (amount >= 1),          -- the price
  pay_amount  numeric(14, 2) not null,                              -- what the QR asks for (price + paise)
  ref         text not null unique,                                 -- UPI note, e.g. PAYK7Q2M9XH
  status      text not null default 'pending' check (status in ('pending', 'paid', 'underpaid')),
  order_id    text,
  customer    text,
  note        text,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  paid_at     timestamptz,
  paid_amount numeric(14, 2),                                       -- what the bank says was paid
  utr         text,
  bank        text,
  payer       text,
  matched_by  text check (matched_by in ('ref', 'amount', 'utr')),
  utr_tries   integer not null default 0,
  unique (merchant, utr)
);
create index if not exists upi_payments_open_idx on upi_payments (merchant, pay_amount) where status = 'pending';
create index if not exists upi_payments_order_idx on upi_payments (merchant, order_id);

-- Genuine UPI credit alerts read from the bank's emails, per inbox.
create table if not exists upi_alerts (
  merchant    text not null,
  utr         text not null check (utr ~ '^[0-9]{12}$'),
  amount      numeric(14, 2) not null check (amount > 0),
  bank        text,
  payer       text,
  ref         text,
  received_at timestamptz not null,                                 -- when Gmail received the email
  payment_id  text unique references upi_payments (id),
  created_at  timestamptz not null default now(),
  primary key (merchant, utr)
);
create index if not exists upi_alerts_open_idx on upi_alerts (merchant, received_at) where payment_id is null;

-- Where each inbox reader got to, and a throttle so only one reader per inbox runs at a time.
create table if not exists upi_sync (
  merchant     text primary key,
  last_run     timestamptz not null default 'epoch',
  last_uid     bigint not null default 0,
  uid_validity bigint not null default 0,
  last_ok      timestamptz,
  last_error   text
);

-- Server only: RLS with no policies, so neither the app_tenant role nor Supabase's public API can read these.
alter table upi_payments enable row level security;
alter table upi_alerts   enable row level security;
alter table upi_sync     enable row level security;

-- Start a payment with a free unique amount. Reopening the same order + amount while its QR is valid returns it.
create or replace function upi_m_create_payment(p_merchant text, p_id text, p_amount numeric, p_ref text, p_minutes integer,
                                                p_order_id text, p_customer text, p_note text, p_metadata jsonb)
returns setof upi_payments
language plpgsql
as $$
declare
  r upi_payments%rowtype;
  paise integer;
begin
  if p_merchant is null or p_merchant = '' then
    raise exception 'BAD_MERCHANT';
  end if;
  if p_amount is null or p_amount < 1 or p_amount <> round(p_amount, 2) then
    raise exception 'BAD_AMOUNT';
  end if;
  perform pg_advisory_xact_lock(hashtext('upi_payment_alloc:' || p_merchant));   -- one allocator per merchant at a time
  if p_order_id is not null then
    select * into r from upi_payments x
      where x.merchant = p_merchant and x.order_id = p_order_id and x.status = 'pending' and x.amount = p_amount
        and x.expires_at > now() + interval '2 minutes'
      order by x.created_at desc limit 1;
    if r.id is not null then
      return next r;
      return;
    end if;
    if (select count(*) from upi_payments x
        where x.merchant = p_merchant and x.order_id = p_order_id and x.status = 'pending' and x.expires_at > now()) >= 5 then
      raise exception 'TOO_MANY_OPEN';
    end if;
  end if;
  select g into paise from generate_series(1, 99) g
    where not exists (select 1 from upi_payments x
                      where x.merchant = p_merchant and x.status = 'pending' and x.pay_amount = p_amount + g / 100.0
                        and x.expires_at > now() - interval '30 minutes')
      and not exists (select 1 from upi_alerts a
                      where a.merchant = p_merchant and a.payment_id is null and a.amount = p_amount + g / 100.0
                        and a.received_at > now() - interval '10 minutes')
    order by random() limit 1;
  if paise is null then
    raise exception 'NO_FREE_AMOUNT';
  end if;
  insert into upi_payments (id, merchant, amount, pay_amount, ref, order_id, customer, note, metadata, expires_at)
    values (p_id, p_merchant, p_amount, p_amount + paise / 100.0, p_ref, p_order_id, p_customer, p_note,
            coalesce(p_metadata, '{}'::jsonb), now() + make_interval(mins => p_minutes))
    returning * into r;
  return next r;
end;
$$;

-- Settle one payment with one alert of the same merchant, exactly once each.
-- Returns the payment, or nothing if either was used or they belong to different merchants.
create or replace function upi_m_settle(p_merchant text, p_payment text, p_utr text, p_by text)
returns setof upi_payments
language plpgsql
as $$
declare
  r upi_payments%rowtype;
  a upi_alerts%rowtype;
begin
  select * into r from upi_payments where id = p_payment and merchant = p_merchant for update;
  select * into a from upi_alerts where merchant = p_merchant and utr = p_utr for update;
  if r.id is null or a.utr is null or r.status <> 'pending' or a.payment_id is not null then
    return;
  end if;
  update upi_alerts set payment_id = r.id where merchant = p_merchant and utr = a.utr;
  update upi_payments set status = case when a.amount >= r.pay_amount then 'paid' else 'underpaid' end,
    paid_at = now(), paid_amount = a.amount, utr = a.utr, bank = a.bank, payer = a.payer, matched_by = p_by
    where id = r.id
    returning * into r;
  return next r;
end;
$$;

-- Match a merchant's unmatched alerts to its open payments: by reference note first, then by the unique amount.
create or replace function upi_m_match_alerts(p_merchant text)
returns setof upi_payments
language plpgsql
as $$
declare
  a upi_alerts%rowtype;
  pid text;
  how text;
  r upi_payments%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext('upi_match:' || p_merchant));
  for a in select * from upi_alerts u
           where u.merchant = p_merchant and u.payment_id is null and u.received_at > now() - interval '3 days'
           order by u.received_at
  loop
    pid := null;
    if a.ref is not null then
      select x.id into pid from upi_payments x
        where x.merchant = p_merchant and x.status = 'pending' and x.ref = a.ref
          and a.received_at between x.created_at - interval '2 minutes' and x.expires_at + interval '30 minutes';
      how := 'ref';
    end if;
    if pid is null then
      select min(x.id) into pid from upi_payments x
        where x.merchant = p_merchant and x.status = 'pending' and x.pay_amount = a.amount
          and a.received_at between x.created_at - interval '2 minutes' and x.expires_at + interval '30 minutes'
        having count(*) = 1;
      how := 'amount';
    end if;
    if pid is not null then
      for r in select * from upi_m_settle(p_merchant, pid, a.utr, how) loop
        return next r;
      end loop;
    end if;
  end loop;
end;
$$;

-- Save alerts read from a merchant's inbox (repeats are ignored) and match them. Returns the payments that got settled.
create or replace function upi_m_ingest_alerts(p_merchant text, p_alerts jsonb)
returns setof upi_payments
language plpgsql
as $$
begin
  insert into upi_alerts (merchant, utr, amount, bank, payer, ref, received_at)
    select p_merchant, e->>'utr', (e->>'amount')::numeric, left(e->>'bank', 60), left(e->>'payer', 120), nullif(e->>'ref', ''),
           least((e->>'receivedAt')::timestamptz, now())
    from jsonb_array_elements(coalesce(p_alerts, '[]'::jsonb)) e
    where e->>'utr' ~ '^[0-9]{12}$' and e->>'amount' ~ '^[0-9]+(\.[0-9]{1,2})?$'
  on conflict (merchant, utr) do nothing;
  return query select * from upi_m_match_alerts(p_merchant);
end;
$$;

-- "I've paid": the customer gives the UTR from their UPI app. Returns {result, settled}:
-- result is 'paid' / 'underpaid' (settled now or before), 'not_found' or 'used'.
create or replace function upi_m_claim_utr(p_merchant text, p_payment text, p_utr text)
returns json
language plpgsql
as $$
declare
  r upi_payments%rowtype;
  a upi_alerts%rowtype;
  s upi_payments%rowtype;
begin
  select * into r from upi_payments where id = p_payment and merchant = p_merchant for update;
  if r.id is null then
    raise exception 'NOT_FOUND';
  end if;
  if r.status <> 'pending' then
    return json_build_object('result', r.status, 'settled', false);
  end if;
  if r.utr_tries >= 5 then
    raise exception 'TOO_MANY_TRIES';
  end if;
  update upi_payments set utr_tries = utr_tries + 1 where id = r.id;
  select * into a from upi_alerts where merchant = p_merchant and utr = p_utr;
  if a.utr is null or a.received_at not between r.created_at - interval '2 minutes' and r.expires_at + interval '48 hours' then
    return json_build_object('result', 'not_found', 'settled', false);
  end if;
  if a.payment_id is not null then
    return json_build_object('result', 'used', 'settled', false);
  end if;
  select * into s from upi_m_settle(p_merchant, r.id, a.utr, 'utr');
  return json_build_object('result', s.status, 'settled', true);
end;
$$;

-- Inbox reader throttle: returns where to continue from, only if no reader ran in the last p_min_seconds.
create or replace function upi_m_claim_sync(p_merchant text, p_min_seconds integer)
returns table (last_uid bigint, uid_validity bigint)
language plpgsql
as $$
begin
  insert into upi_sync (merchant) values (p_merchant) on conflict (merchant) do nothing;
  return query
    update upi_sync s set last_run = now()
      where s.merchant = p_merchant and s.last_run < now() - make_interval(secs => p_min_seconds)
      returning s.last_uid, s.uid_validity;
end;
$$;

create or replace function upi_m_finish_sync(p_merchant text, p_last_uid bigint, p_uid_validity bigint, p_error text)
returns void
language sql
as $$
  update upi_sync set
    last_uid     = case when p_last_uid is null then last_uid
                        when p_uid_validity = uid_validity then greatest(last_uid, p_last_uid)
                        else p_last_uid end,
    uid_validity = coalesce(p_uid_validity, uid_validity),
    last_ok      = case when p_error is null then now() else last_ok end,
    last_error   = left(p_error, 300)
  where merchant = p_merchant;
$$;
