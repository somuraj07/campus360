"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Check, Clock, LogOut, RefreshCw, ShieldCheck, Smartphone, X } from "lucide-react";
import BrandLogo from "@/app/_components/components/common/TimellyLogo";
import { Alert, Badge, DataTable, LoadingBlock, Panel, Segmented, Td, TextInput, Th, btnClass } from "@/app/_components/components/common/ui";
import { ROUTES } from "@/app/_components/constants/routes";
import { signOutOfDevice } from "@/lib/auth/clientSignOut";

type Cycle = "MONTHLY" | "ANNUAL";
type PlanRow = {
  key: string;
  name: string;
  maxStudents: number | null;
  monthly: number;
  annual: number;
  annualSaving: number;
  available: boolean;
};
type PaidRow = {
  id: string;
  plan: string;
  cycle: string;
  amount: number;
  paidAmount: number | null;
  status: string;
  utr: string | null;
  paidAt: string | null;
  periodStart: string | null;
  periodEnd: string | null;
};
type Status = {
  state: "LEGACY" | "TRIAL" | "ACTIVE" | "EXPIRED";
  endsAt: string | null;
  schoolName?: string;
  canManage: boolean;
  plan?: string | null;
  cycle?: string | null;
  studentCount?: number;
  recommendedPlan?: string;
  annualMonthsCharged?: number;
  plans?: PlanRow[];
  paymentsReady?: boolean;
  testMode?: boolean;
  payments?: PaidRow[];
};
type UpiPayment = {
  id: string;
  status: "pending" | "expired" | "paid" | "underpaid";
  amount: number;
  payAmount: number;
  upiId: string;
  payeeName: string;
  link: string;
  qr?: string;
  ref: string;
  expiresAt: string;
  serverTime: string;
};

const ROLE_HOME: Record<string, string> = {
  SUPERADMIN: ROUTES.SUPERADMIN,
  SCHOOLADMIN: ROUTES.SCHOOLADMIN,
  CHAIRMAN: ROUTES.CHAIRMAN,
  TEACHER: ROUTES.TEACHER,
  STUDENT: ROUTES.PARENT,
};

const rupees = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
const fmtDate = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-";
const daysUntil = (v: string) => Math.max(0, Math.ceil((Date.parse(v) - Date.now()) / 86_400_000));

function CheckoutDialog({
  payment: initial,
  planName,
  testMode,
  onClose,
  onPaid,
}: {
  payment: UpiPayment;
  planName: string;
  testMode: boolean;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [payment, setPayment] = useState(initial);
  const [now, setNow] = useState(() => Date.now());
  const [utr, setUtr] = useState("");
  const [utrBusy, setUtrBusy] = useState(false);
  const [utrMessage, setUtrMessage] = useState<string | null>(null);
  // The server's clock decides expiry; this is the offset to it, for the countdown only.
  const [skew] = useState(() => Date.parse(initial.serverTime) - Date.now());
  const paidRef = useRef(false);

  const apply = useCallback(
    (p: UpiPayment | undefined) => {
      if (!p) return;
      setPayment((prev) => ({ ...prev, ...p, qr: prev.qr }));
      if (p.status === "paid" && !paidRef.current) {
        paidRef.current = true;
        onPaid();
      }
    },
    [onPaid]
  );

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Ask the server every few seconds whether the bank's credit alert has arrived.
  useEffect(() => {
    if (payment.status !== "pending" && payment.status !== "expired") return;
    let stopped = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/billing/checkout/${payment.id}`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (!stopped && res.ok) apply(data?.payment);
      } catch {
        // offline for a moment: the next poll retries
      }
    };
    // An expired QR can still be settled by a late bank alert, so keep checking, just less often.
    const timer = setInterval(poll, payment.status === "pending" ? 5000 : 20000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [payment.id, payment.status, apply]);

  const act = async (body: { action: "utr"; utr: string } | { action: "simulate" }) => {
    setUtrBusy(true);
    setUtrMessage(null);
    try {
      const res = await fetch(`/api/billing/checkout/${payment.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setUtrMessage(data.message || "Could not check the payment. Please try again.");
      else {
        apply(data.payment);
        if (data.result === "not_found") {
          setUtrMessage(`We haven't received a payment with that UTR yet. Wait a minute and try again (${data.triesLeft} tries left).`);
        } else if (data.result === "used") {
          setUtrMessage("That UTR has already been used for another payment.");
        }
      }
    } catch {
      setUtrMessage("Could not check the payment. Please try again.");
    } finally {
      setUtrBusy(false);
    }
  };

  const secondsLeft = Math.max(0, Math.floor((Date.parse(payment.expiresAt) - (now + skew)) / 1000));
  const expired = payment.status === "expired" || (payment.status === "pending" && secondsLeft === 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-overlay p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        className="max-h-dvh w-full overflow-y-auto rounded-t-2xl border border-line bg-surface shadow-pop sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 id="checkout-title" className="text-base font-semibold text-fg">
              Pay for {planName}
            </h2>
            <p className="mt-0.5 text-xs text-fg-subtle">UPI to {payment.payeeName} · {payment.upiId}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-fg-subtle hover:bg-elev-2 hover:text-fg">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {payment.status === "paid" ? (
            <div className="py-6 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Check size={24} />
              </span>
              <p className="mt-3 text-base font-semibold text-fg">Payment received</p>
              <p className="mt-1 text-sm text-fg-muted">Your plan is active. Taking you to your dashboard…</p>
            </div>
          ) : payment.status === "underpaid" ? (
            <Alert tone="warning">
              We received less than {rupees(payment.payAmount)}, so the plan wasn&apos;t activated. Please contact support with your UTR and we&apos;ll sort it out.
            </Alert>
          ) : expired ? (
            <div className="space-y-3">
              <Alert tone="warning">This QR code has expired. If you already paid, enter the UTR below; otherwise start again.</Alert>
              <button type="button" onClick={onClose} className={`${btnClass("secondary")} w-full`}>
                Start again
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-line bg-elev-1 p-4 text-center">
                <p className="text-xs text-fg-subtle">Pay exactly</p>
                <p className="mt-0.5 text-3xl font-semibold tracking-tight text-fg">{rupees(payment.payAmount)}</p>
                <p className="mt-1 text-xs text-fg-subtle">
                  {rupees(payment.amount)} plus {Math.round((payment.payAmount - payment.amount) * 100)} paise, so we can tell your payment apart. Don&apos;t round it.
                </p>
              </div>

              {payment.qr && (
                <div className="mx-auto hidden w-56 rounded-xl bg-white p-3 sm:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: payment.qr }} />
              )}
              <p className="hidden text-center text-xs text-fg-subtle sm:block">Scan with any UPI app (GPay, PhonePe, Paytm, BHIM)</p>

              <a href={payment.link} className={`${btnClass("primary")} h-11 w-full sm:hidden`}>
                <Smartphone size={16} /> Pay with a UPI app
              </a>

              <p className="flex items-center justify-center gap-1.5 text-xs text-fg-muted">
                <Clock size={13} />
                Waiting for your payment · {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")} left
              </p>

              {testMode && (
                <button type="button" disabled={utrBusy} onClick={() => act({ action: "simulate" })} className={`${btnClass("secondary")} w-full`}>
                  Test mode: simulate payment
                </button>
              )}
            </>
          )}

          {(payment.status === "pending" || payment.status === "expired") && (
            <form
              className="border-t border-line pt-4"
              onSubmit={(e) => {
                e.preventDefault();
                void act({ action: "utr", utr });
              }}
            >
              <p className="text-[13px] font-medium text-fg">Already paid but still waiting?</p>
              <p className="mt-0.5 text-xs text-fg-subtle">Enter the 12-digit UTR / reference number from your UPI app.</p>
              <div className="mt-2 flex gap-2">
                <TextInput
                  value={utr}
                  onChange={(e) => setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  inputMode="numeric"
                  placeholder="12-digit UTR"
                  aria-label="UTR number"
                  className="font-mono"
                />
                <button type="submit" disabled={utrBusy || utr.length !== 12} className={`${btnClass("secondary")} h-11 shrink-0`}>
                  {utrBusy ? "Checking…" : "Verify"}
                </button>
              </div>
              {utrMessage && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{utrMessage}</p>}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SubscriptionPage() {
  const { data: session, status: sessionStatus, update } = useSession();
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cycle, setCycle] = useState<Cycle>("MONTHLY");
  const [starting, setStarting] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<{ payment: UpiPayment; planName: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const home = ROLE_HOME[session?.user?.role ?? ""] ?? ROUTES.LOGIN;

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/status", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message);
      setStatus(data);
      setError(null);
      return data as Status;
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Could not load your plan. Please try again.");
      return null;
    }
  }, []);

  useEffect(() => {
    if (sessionStatus === "unauthenticated") window.location.replace(ROUTES.LOGIN);
    if (sessionStatus !== "authenticated") return;
    // Re-read the plan into the session first: a renewal or an extension since the last sync
    // must unlock straight away.
    void update().finally(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionStatus]);

  const refresh = async () => {
    setRefreshing(true);
    await update();
    const fresh = await load();
    setRefreshing(false);
    if (fresh && fresh.state !== "EXPIRED" && !fresh.canManage) window.location.assign(home);
  };

  const startCheckout = async (plan: PlanRow) => {
    setStarting(plan.key);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: plan.key, cycle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.message || "Could not start the payment. Please try again.");
      else setCheckout({ payment: data.payment, planName: `${plan.name} · ${cycle === "ANNUAL" ? "Annual" : "Monthly"}` });
    } catch {
      setError("Could not start the payment. Please check your connection and try again.");
    } finally {
      setStarting(null);
    }
  };

  const onPaid = useCallback(async () => {
    await update();
    await load();
    setTimeout(() => window.location.assign(home), 1800);
  }, [update, load, home]);

  const locked = status?.state === "EXPIRED";
  const currentPlanName = status?.plans?.find((p) => p.key === status.plan)?.name;

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <BrandLogo isbrandLogoWhite={false} />
          <button type="button" onClick={() => signOutOfDevice({ callbackUrl: ROUTES.LOGIN })} className={btnClass("ghost", "sm")}>
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {!status && !error && <LoadingBlock label="Loading your plan…" />}
        {error && <Alert tone="error">{error}</Alert>}

        {status && (
          <>
            <section>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-fg">{status.schoolName ?? "Subscription"}</p>
              <h1 className="text-[22px] font-semibold tracking-tight text-fg sm:text-[28px]">
                {locked
                  ? status.plan
                    ? "Your plan has ended"
                    : "Your free trial has ended"
                  : status.state === "TRIAL"
                    ? `Free trial: ${daysUntil(status.endsAt!)} day${daysUntil(status.endsAt!) === 1 ? "" : "s"} left`
                    : status.state === "ACTIVE"
                      ? `${currentPlanName ?? "Plan"} plan is active`
                      : "No plan needed"}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-fg-muted">
                {locked
                  ? status.canManage
                    ? "Choose a plan to unlock the school for your staff, teachers and parents. Your data is safe and nothing has been deleted."
                    : "Your school's access is paused. Please ask your school administrator to renew the plan. Nothing has been deleted."
                  : status.state === "TRIAL"
                    ? `Your trial ends on ${fmtDate(status.endsAt)}. Choose a plan any time; the paid period starts when the trial ends.`
                    : status.state === "ACTIVE"
                      ? `Paid until ${fmtDate(status.endsAt)}. Renewing early adds to the time you already have.`
                      : "Your school doesn't need a subscription."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {!locked && (
                  <a href={home} className={btnClass("secondary")}>
                    Go to dashboard
                  </a>
                )}
                {locked && !status.canManage && (
                  <button type="button" onClick={refresh} disabled={refreshing} className={btnClass("primary")}>
                    <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> Check again
                  </button>
                )}
              </div>
            </section>

            {status.canManage && status.plans && status.state !== "LEGACY" && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-fg-muted">
                    Your school has <span className="font-semibold text-fg">{status.studentCount?.toLocaleString("en-IN")}</span> active
                    students.
                  </p>
                  <Segmented<Cycle>
                    value={cycle}
                    onChange={setCycle}
                    options={[
                      { value: "MONTHLY", label: "Monthly" },
                      { value: "ANNUAL", label: `Annual · ${12 - (status.annualMonthsCharged ?? 10)} months free` },
                    ]}
                  />
                </div>

                {!status.paymentsReady && <Alert tone="warning">Online payment isn&apos;t set up yet. Please contact support to activate your plan.</Alert>}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {status.plans.map((plan) => {
                    const price = cycle === "ANNUAL" ? plan.annual : plan.monthly;
                    const recommended = plan.key === status.recommendedPlan;
                    const isCurrent = status.state === "ACTIVE" && plan.key === status.plan;
                    return (
                      <div
                        key={plan.key}
                        className={`flex flex-col rounded-2xl border bg-elev-1 p-5 ${
                          recommended ? "border-primary ring-2 ring-primary/20" : "border-line"
                        } ${plan.available ? "" : "opacity-60"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-base font-semibold text-fg">{plan.name}</h2>
                          {isCurrent ? <Badge tone="green">Current</Badge> : recommended ? <Badge tone="navy">Fits your school</Badge> : null}
                        </div>
                        <p className="mt-1 text-xs text-fg-subtle">
                          {plan.maxStudents === null ? "More than 1,000 students" : `Up to ${plan.maxStudents.toLocaleString("en-IN")} students`}
                        </p>
                        <p className="mt-4 text-3xl font-semibold tracking-tight text-fg">
                          {rupees(price)}
                          <span className="text-sm font-normal text-fg-subtle"> / {cycle === "ANNUAL" ? "year" : "month"}</span>
                        </p>
                        <p className="mt-1 min-h-8 text-xs text-fg-subtle">
                          {cycle === "ANNUAL"
                            ? `Works out to ${rupees(Math.round(plan.annual / 12))} a month. You save ${rupees(plan.annualSaving)}.`
                            : `${rupees(plan.annual)} if you pay for the year.`}
                        </p>
                        <button
                          type="button"
                          disabled={!plan.available || !status.paymentsReady || starting !== null}
                          onClick={() => startCheckout(plan)}
                          className={`${btnClass(recommended ? "primary" : "secondary")} mt-4 w-full`}
                        >
                          {starting === plan.key ? "Starting…" : !plan.available ? "Too small for your school" : isCurrent ? "Renew" : "Choose plan"}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
                  <ShieldCheck size={14} className="text-primary" />
                  Pay by UPI from any app. Every plan includes all features for your whole school; the only difference is the number of students.
                </p>
              </section>
            )}

            {status.canManage && (status.payments?.length ?? 0) > 0 && (
              <Panel title="Payments" bodyClassName="p-0">
                <DataTable
                  minWidth={640}
                  head={
                    <tr>
                      <Th>Paid on</Th>
                      <Th>Plan</Th>
                      <Th>Period</Th>
                      <Th>UTR</Th>
                      <Th align="right">Amount</Th>
                    </tr>
                  }
                >
                  {status.payments!.map((p) => (
                    <tr key={p.id}>
                      <Td>{fmtDate(p.paidAt)}</Td>
                      <Td>
                        {status.plans?.find((x) => x.key === p.plan)?.name ?? p.plan} · {p.cycle === "ANNUAL" ? "Annual" : "Monthly"}
                        {p.status === "UNDERPAID" && <span className="ml-2"><Badge tone="red">Underpaid</Badge></span>}
                      </Td>
                      <Td>{p.periodStart ? `${fmtDate(p.periodStart)} – ${fmtDate(p.periodEnd)}` : "-"}</Td>
                      <Td className="font-mono text-xs">{p.utr ?? "-"}</Td>
                      <Td align="right">{rupees(p.paidAmount ?? p.amount)}</Td>
                    </tr>
                  ))}
                </DataTable>
              </Panel>
            )}
          </>
        )}
      </main>

      {checkout && (
        <CheckoutDialog
          payment={checkout.payment}
          planName={checkout.planName}
          testMode={Boolean(status?.testMode)}
          onClose={() => setCheckout(null)}
          onPaid={onPaid}
        />
      )}
    </div>
  );
}
