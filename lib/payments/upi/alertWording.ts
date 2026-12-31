import { simpleParser } from "mailparser";
import alerts from "codemode-upi-pay/src/alerts.js";

/**
 * codemode-upi-pay 1.0.0 reads "Rs.500.37 is credited" but not "Rs.500.37 is successfully credited", so a bank
 * that words its alerts that way would never confirm a payment. When the library can't read an email, this
 * reads it once more without that word. The sender check (bank domain + DKIM/DMARC, as judged by Gmail) is the
 * library's own and runs first, exactly as it does for every other alert.
 */
export function withoutFillerWords(text: string): string {
  return text.replace(/\bsuccessfully\s+(?=(?:credited|received|deposited)\b)/gi, "");
}

const libraryToAlert = alerts.toAlert;

export const toAlert: typeof alerts.toAlert = async (raw, receivedAt, opts = {}) => {
  const alert = await libraryToAlert(raw, receivedAt, opts);
  if (alert) return alert;

  const sender = alerts.verifySender(raw, alerts.senderList(opts.alertSenders), opts.authServer);
  if (!sender.ok) return null;
  const mail = await simpleParser(raw, { skipImageLinks: true, skipTextToHtml: true, skipTextLinks: true });
  const body = mail.text || alerts.htmlToText(mail.html || "");
  const info = alerts.parseAlert(withoutFillerWords(mail.subject ?? ""), withoutFillerWords(body), {
    refRe: opts.refRe,
    ownVpa: opts.ownVpa,
  });
  return info && { ...info, bank: alerts.bankName(sender.domain), receivedAt: new Date(receivedAt ?? Date.now()).toISOString() };
};

/** The library's inbox reader looks `toAlert` up on this object for each email, so this is where it is replaced. */
export function readMoreAlertWordings(): void {
  alerts.toAlert = toAlert;
}
