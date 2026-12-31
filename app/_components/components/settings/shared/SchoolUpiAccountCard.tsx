import { useEffect, useState } from "react";
import { IndianRupee, Lock, Mail, User } from "lucide-react";
import SearchInput from "../../common/SearchInput";
import { CardTitle, Field } from "../SettingsPrimitives";
import { CARD_BODY_CLASS, CARD_CLASS, CARD_HEADER_CLASS } from "../portalSettingsTypes";

/**
 * The school's own UPI collection account. Parents pay fees and workshops straight to this UPI
 * ID; a payment is confirmed from the bank's credit-alert email in the Gmail inbox given here.
 * The app password is write-only: the server stores it encrypted and only says whether one is saved.
 */
export function SchoolUpiAccountCard() {
  const [upiId, setUpiId] = useState("");
  const [payeeName, setPayeeName] = useState("");
  const [gmailUser, setGmailUser] = useState("");
  const [appPassword, setAppPassword] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/school/settings", { credentials: "include" });
        const data = await res.json();
        if (!cancelled && res.ok && data.settings) {
          setUpiId(data.settings.upiId ?? "");
          setPayeeName(data.settings.upiPayeeName ?? "");
          setGmailUser(data.settings.upiGmailUser ?? "");
          setPasswordSaved(Boolean(data.settings.upiGmailAppPasswordSet));
        }
      } catch {
        if (!cancelled) setMessage({ type: "error", text: "Failed to load payment settings" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ready = Boolean(upiId.trim() && gmailUser.trim() && (passwordSaved || appPassword.trim()));

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/school/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          upiId: upiId.trim() || null,
          upiPayeeName: payeeName.trim() || null,
          upiGmailUser: gmailUser.trim() || null,
          // Left empty = keep the password that is already saved.
          ...(appPassword.trim() ? { upiGmailAppPassword: appPassword.trim() } : {}),
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (res.ok) {
        setPasswordSaved(Boolean(data?.settings?.upiGmailAppPasswordSet));
        setAppPassword("");
        setMessage({
          type: "success",
          text: ready ? "Saved. Parents can now pay online." : "Saved. Fill in all the fields to turn on online payments.",
        });
      } else {
        setMessage({ type: "error", text: data?.message ?? "Failed to save" });
      }
    } catch {
      setMessage({ type: "error", text: "Failed to save" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={CARD_CLASS}>
      <div className={CARD_HEADER_CLASS}>
        <CardTitle
          icon={<IndianRupee className="text-primary" size={22} />}
          title="Online payments (UPI)"
          subtitle="Parents pay straight to your school's UPI ID. The money goes directly to your bank."
        />
      </div>
      <div className={CARD_BODY_CLASS}>
        {loading ? (
          <div className="flex items-center gap-2 text-fg-muted">
            <div className="w-4 h-4 border-2 border-line-strong border-t-primary rounded-full animate-spin" />
            Loading…
          </div>
        ) : (
          <>
            <Field label="School UPI ID">
              <SearchInput value={upiId} onChange={setUpiId} icon={IndianRupee} variant="glass" className="mt-2" placeholder="e.g. schoolname@okhdfcbank" />
            </Field>
            <Field label="Name parents see when paying" className="mt-4">
              <SearchInput value={payeeName} onChange={setPayeeName} icon={User} variant="glass" className="mt-2" placeholder="Leave empty to use the school name" />
            </Field>
            <Field label="Gmail that receives the bank's payment alerts" className="mt-4">
              <SearchInput value={gmailUser} onChange={setGmailUser} icon={Mail} variant="glass" className="mt-2" placeholder="e.g. accounts@yourschool.com" />
              <p className="mt-2 text-xs text-fg-subtle">
                Your bank emails this inbox each time money arrives in the account. We read only those alerts to confirm a payment.
              </p>
            </Field>
            <Field label="Google app password" className="mt-4">
              <SearchInput
                value={appPassword}
                onChange={setAppPassword}
                type="password"
                icon={Lock}
                variant="glass"
                className="mt-2"
                placeholder={passwordSaved ? "Saved. Type a new one only to replace it" : "16-letter app password"}
              />
              <p className="mt-2 text-xs text-fg-subtle">
                Not your Gmail password. Create one in your Google Account under Security, 2-Step Verification, App passwords. It is stored encrypted and never shown again.
              </p>
            </Field>
            {message && (
              <p className={`mt-3 text-sm ${message.type === "success" ? "text-primary" : "text-red-700 dark:text-red-400"}`}>
                {message.text}
              </p>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="mt-4 px-5 py-2.5 rounded-xl bg-primary/20 text-primary border border-primary/30 font-medium hover:bg-primary/30 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "Saving…" : "Save payment settings"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
