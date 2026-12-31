import nodemailer from "nodemailer";
import { logger } from "@/lib/logger";

/**
 * Small transactional mailer on the same SMTP_* settings as the fees backup email.
 * Never throws: returns false when SMTP isn't configured or the send fails, so a mail outage
 * can't break the request that triggered it.
 */
export async function sendMail(options: { to: string; subject: string; text: string; html?: string; replyTo?: string }): Promise<boolean> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER?.trim();
  // Gmail app passwords may be pasted with spaces
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, "").trim();
  const from = process.env.SMTP_FROM?.trim() || user;
  if (!host || !user || !pass || !from || !options.to) return false;

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port === 587,
      auth: { user, pass },
    });
    await transporter.sendMail({ from, to: options.to, subject: options.subject, text: options.text, html: options.html, replyTo: options.replyTo });
    return true;
  } catch (error) {
    logger.error("send_mail_failed", error instanceof Error ? error.message : error);
    return false;
  }
}

/** Where trial requests are sent: PLATFORM_OWNER_EMAIL, else the SMTP account itself. */
export function platformOwnerEmail(): string | null {
  return process.env.PLATFORM_OWNER_EMAIL?.trim() || process.env.SMTP_USER?.trim() || null;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function appBaseUrl(): string {
  return (process.env.NEXTAUTH_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
}
