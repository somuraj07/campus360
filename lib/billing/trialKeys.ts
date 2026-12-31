import crypto from "crypto";

/** How long an unused key can still be redeemed. */
export const TRIAL_KEY_VALID_DAYS = 14;

// No 0/O/1/I/L: keys get read out over the phone and typed by hand.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** e.g. TRIAL-7KQ2-M9XH-4TBD (12 random characters, ~59 bits). */
export function generateTrialKey(): string {
  const bytes = crypto.randomBytes(12);
  let body = "";
  for (let i = 0; i < 12; i++) body += ALPHABET[bytes[i] % ALPHABET.length];
  return `TRIAL-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}`;
}

/** Upper-case, drop spaces/dashes: "trial 7kq2-m9xh-4tbd" and "TRIAL-7KQ2-M9XH-4TBD" are the same key. */
export function normalizeTrialKey(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashTrialKey(input: string): string {
  return crypto.createHash("sha256").update(normalizeTrialKey(input)).digest("hex");
}

export function trialKeyHint(key: string): string {
  return normalizeTrialKey(key).slice(-4);
}

export type TrialKeyState = "UNUSED" | "USED" | "REVOKED" | "EXPIRED";

export function trialKeyState(
  key: { usedAt: Date | null; revokedAt: Date | null; expiresAt: Date },
  now = Date.now()
): TrialKeyState {
  if (key.usedAt) return "USED";
  if (key.revokedAt) return "REVOKED";
  if (key.expiresAt.getTime() <= now) return "EXPIRED";
  return "UNUSED";
}
