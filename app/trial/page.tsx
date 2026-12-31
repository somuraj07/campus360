"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowRight, CheckCircle2, KeyRound } from "lucide-react";
import AuthShell from "@/app/_components/auth/AuthShell";
import { Alert, Field, Segmented, TextInput, btnClass, fieldClass } from "@/app/_components/components/common/ui";
import { ROUTES } from "@/app/_components/constants/routes";
import { TRIAL_DAYS } from "@/lib/billing/plans";

type Mode = "request" | "key";

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

function RequestForm({ onHaveKey }: { onHaveKey: () => void }) {
  const [form, setForm] = useState({ schoolName: "", contactName: "", email: "", phone: "", city: "", studentCount: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const students = Number(form.studentCount);
      const { ok, data } = await postJson("/api/trial/request", {
        schoolName: form.schoolName,
        contactName: form.contactName,
        email: form.email,
        phone: form.phone,
        city: form.city || undefined,
        studentCount: Number.isInteger(students) && students > 0 ? students : undefined,
        message: form.message || undefined,
      });
      if (!ok) setError(typeof data.message === "string" ? data.message : "Could not send your request. Please try again.");
      else setSent(true);
    } catch {
      setError("Could not send your request. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
        <h2 className="text-lg font-semibold text-fg">Request sent</h2>
        <p className="text-sm text-fg-muted">
          We&apos;ll review it and send a trial key to <span className="font-medium text-fg">{form.email}</span>. Enter the key here to start
          your {TRIAL_DAYS}-day free trial.
        </p>
        <button type="button" onClick={onHaveKey} className={`${btnClass("secondary")} w-full`}>
          I have my trial key
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="error">{error}</Alert>}
      <Field label="School name" required>
        <TextInput required value={form.schoolName} onChange={set("schoolName")} maxLength={120} autoComplete="organization" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" required>
          <TextInput required value={form.contactName} onChange={set("contactName")} maxLength={80} autoComplete="name" />
        </Field>
        <Field label="Phone" required>
          <TextInput required type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} maxLength={16} autoComplete="tel" />
        </Field>
      </div>
      <Field label="Email" required hint="Your trial key is sent here.">
        <TextInput required type="email" value={form.email} onChange={set("email")} maxLength={160} autoComplete="email" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="City">
          <TextInput value={form.city} onChange={set("city")} maxLength={80} />
        </Field>
        <Field label="Number of students">
          <TextInput type="number" inputMode="numeric" min={1} value={form.studentCount} onChange={set("studentCount")} />
        </Field>
      </div>
      <Field label="Anything we should know?">
        <textarea value={form.message} onChange={set("message")} maxLength={600} rows={2} className={`${fieldClass} h-auto py-2.5`} />
      </Field>
      <button type="submit" disabled={busy} className={`${btnClass("primary")} h-11 w-full`}>
        {busy ? "Sending…" : "Request free trial"}
      </button>
    </form>
  );
}

function KeyForm({ initialKey }: { initialKey: string }) {
  const [form, setForm] = useState({ key: initialKey, schoolName: "", adminName: "", email: "", phone: "", city: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { ok, data } = await postJson("/api/trial/activate", form);
      if (!ok) {
        setError(typeof data.message === "string" ? data.message : "Could not start your trial. Please try again.");
        return;
      }
      const result = await signIn("credentials", { redirect: false, email: form.email, password: form.password });
      // The school exists either way; if the automatic sign-in fails, the login page takes over.
      window.location.assign(result?.error ? `${ROUTES.LOGIN}?email=${encodeURIComponent(form.email)}` : ROUTES.SCHOOLADMIN);
    } catch {
      setError("Could not start your trial. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert tone="error">{error}</Alert>}
      <Field label="Trial key" required hint="From the email we sent you, e.g. TRIAL-7KQ2-M9XH-4TBD">
        <TextInput
          required
          icon={KeyRound}
          value={form.key}
          onChange={set("key")}
          maxLength={40}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="font-mono uppercase tracking-wider"
        />
      </Field>
      <Field label="School name" required>
        <TextInput required value={form.schoolName} onChange={set("schoolName")} maxLength={120} autoComplete="organization" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" required>
          <TextInput required value={form.adminName} onChange={set("adminName")} maxLength={80} autoComplete="name" />
        </Field>
        <Field label="City">
          <TextInput value={form.city} onChange={set("city")} maxLength={80} />
        </Field>
      </div>
      <Field label="Email" required hint="You'll sign in with this.">
        <TextInput required type="email" value={form.email} onChange={set("email")} maxLength={160} autoComplete="email" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone">
          <TextInput type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} maxLength={16} autoComplete="tel" />
        </Field>
        <Field label="Create a password" required hint="At least 8 characters">
          <TextInput required type="password" minLength={8} value={form.password} onChange={set("password")} maxLength={100} autoComplete="new-password" />
        </Field>
      </div>
      <button type="submit" disabled={busy} className={`${btnClass("primary")} h-11 w-full`}>
        {busy ? "Setting up your school…" : (
          <>
            Start {TRIAL_DAYS}-day free trial <ArrowRight size={16} />
          </>
        )}
      </button>
    </form>
  );
}

function TrialContent() {
  const keyParam = useSearchParams().get("key") ?? "";
  const [mode, setMode] = useState<Mode>(keyParam ? "key" : "request");

  return (
    <div className="w-full max-w-md">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
        <div className="px-6 pt-7 sm:px-8">
          <span aria-hidden className="mb-5 block h-1 w-10 rounded-full bg-accent" />
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Try it free for {TRIAL_DAYS} days</h1>
          <p className="mt-1.5 text-sm text-fg-muted">
            {mode === "request"
              ? "Tell us about your school and we'll email you a trial key."
              : "Enter your trial key to set up your school. No payment needed."}
          </p>
          <Segmented<Mode>
            className="mt-5"
            value={mode}
            onChange={setMode}
            options={[
              { value: "request", label: "Request a trial" },
              { value: "key", label: "I have a trial key" },
            ]}
          />
        </div>
        <div className="p-6 sm:p-8">
          {mode === "request" ? <RequestForm onHaveKey={() => setMode("key")} /> : <KeyForm initialKey={keyParam} />}
        </div>
        <div className="border-t border-line bg-elev-2 px-8 py-4 text-center text-xs text-fg-subtle">
          Already have an account?{" "}
          <Link href={ROUTES.LOGIN} className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function TrialPage() {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <TrialContent />
      </Suspense>
    </AuthShell>
  );
}
