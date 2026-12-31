"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParentT } from "@/app/_components/i18n/parent/ParentI18n";

/**
 * Blocks the parent portal until the parent has acknowledged the current privacy
 * policy on behalf of their child. Fails open on network errors so an outage of
 * /api/consent never locks parents out of fee payments.
 */
export default function ParentConsentGate() {
  const { t } = useParentT();
  const [needsConsent, setNeedsConsent] = useState(false);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/consent", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d && d.accepted === false) setNeedsConsent(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!needsConsent) return null;

  const accept = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/consent", { method: "POST", credentials: "include" });
      if (!res.ok) throw new Error();
      setNeedsConsent(false);
    } catch {
      setError(t("consent.err"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="consent-title"
        className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-fg shadow-pop"
      >
        <h2 id="consent-title" className="text-lg font-semibold text-fg">
          {t("consent.title")}
        </h2>
        <p className="mt-3 text-sm leading-relaxed">
          {t("consent.bodyBefore")}{" "}
          <Link
            href="/privacy-policy"
            target="_blank"
            className="font-medium text-primary underline underline-offset-2"
          >
            {t("consent.policy")}
          </Link>{" "}
          {t("consent.bodyAfter")}
        </p>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-1"
          />
          <span>{t("consent.check")}</span>
        </label>
        {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button
          type="button"
          disabled={!checked || saving}
          onClick={accept}
          className="mt-5 w-full h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          {saving ? t("set.saving") : t("consent.agree")}
        </button>
      </div>
    </div>
  );
}
