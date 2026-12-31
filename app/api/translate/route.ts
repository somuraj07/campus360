import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/tenant";
import { logger } from "@/lib/logger";
import { rateLimit, rateLimitKey } from "@/lib/rateLimit";
import {
  TRANSLATE_LANGS,
  isTranslationConfigured,
  translateTexts,
  type TranslateLang,
} from "@/lib/translate/translateTexts";

const MAX_TEXTS = 100;
const MAX_TEXT_LENGTH = 5000;
const MAX_TOTAL_LENGTH = 30000;

/**
 * POST /api/translate  { target: "en" | "te" | "hi", texts: string[] }
 * → { translations: (string | null)[] } lined up with `texts`; `null` means "show the original".
 *
 * Translates text the signed-in user is already looking at (the parent portal sends what is on
 * screen). It reads no tenant data, so there is no schoolId to resolve — a session is required only
 * to keep the paid translation provider from being used anonymously, and calls are rate limited
 * per user.
 */
export async function POST(req: Request) {
  const auth = await requireSession();
  if (!auth.ok) return NextResponse.json({ message: auth.message }, { status: auth.status });

  if (!isTranslationConfigured()) {
    return NextResponse.json({ message: "Translation is not configured", code: "not_configured" }, { status: 503 });
  }

  const limit = await rateLimit(rateLimitKey("translate", auth.session.user.id), 120, 60);
  if (!limit.allowed) {
    return NextResponse.json(
      { message: "Too many translation requests" },
      { status: 429, headers: { "Retry-After": String(limit.resetInSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
  }
  const { target, texts } = (body ?? {}) as { target?: unknown; texts?: unknown };

  if (typeof target !== "string" || !(TRANSLATE_LANGS as readonly string[]).includes(target)) {
    return NextResponse.json({ message: "Unsupported target language" }, { status: 400 });
  }
  if (!Array.isArray(texts) || texts.length === 0 || texts.length > MAX_TEXTS) {
    return NextResponse.json({ message: `texts must be an array of 1 to ${MAX_TEXTS} strings` }, { status: 400 });
  }
  let total = 0;
  for (const text of texts) {
    if (typeof text !== "string" || text.length === 0 || text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json({ message: `Each text must be a string of 1 to ${MAX_TEXT_LENGTH} characters` }, { status: 400 });
    }
    total += text.length;
  }
  if (total > MAX_TOTAL_LENGTH) {
    return NextResponse.json({ message: "Request is too large" }, { status: 413 });
  }

  try {
    const translations = await translateTexts(texts as string[], target as TranslateLang);
    return NextResponse.json({ translations }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    logger.error("translate_failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
