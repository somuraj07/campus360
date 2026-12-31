import crypto from "crypto";

/**
 * At-rest encryption for a school's Gmail app password (SchoolSettings.upiGmailAppPasswordEnc).
 * AES-256-GCM; the key is derived from UPI_CREDENTIALS_SECRET (falls back to NEXTAUTH_SECRET).
 * Changing that secret makes stored passwords unreadable: schools would have to re-enter them.
 * Format: v1:<iv>:<tag>:<ciphertext>, each base64url.
 */

function key(): Buffer {
  const secret = process.env.UPI_CREDENTIALS_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim();
  if (!secret) throw new Error("UPI_CREDENTIALS_SECRET (or NEXTAUTH_SECRET) must be set to store UPI credentials");
  return crypto.createHash("sha256").update(`upi-credentials:${secret}`).digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(":");
}

/** Null when the value is missing, malformed, or was encrypted with a different secret. */
export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored) return null;
  const [version, iv, tag, data] = stored.split(":");
  if (version !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export const UPI_ID_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/;
