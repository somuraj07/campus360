/**
 * Machine translation for text written by people (circulars, posts, homework, names…), so the parent
 * portal can show it in the language the parent picked. The portal's own wording still comes from the
 * typed dictionaries in `app/_components/i18n/parent`.
 *
 * Providers:
 * - Free, no key (default): MyMemory (api.mymemory.translated.net). About 5,000 characters a day per
 *   server address; set MYMEMORY_EMAIL to any contact address to get about 50,000 a day.
 * - GOOGLE_TRANSLATE_API_KEY set: Google Cloud Translation (Basic, v2) — better quality, no daily cap.
 * Set TRANSLATION_DISABLED=true to switch translation off; text is then shown as written.
 *
 * Results are cached by (target language, sha256 of the text): a translation is a pure function of
 * its input, so the cache is shared across schools and holds nothing a caller did not already send.
 */
import { createHash } from "crypto";
import { redis, isRedisEnabled } from "@/lib/cache/redis";
import { logger } from "@/lib/logger";

export const TRANSLATE_LANGS = ["en", "te", "hi"] as const;
export type TranslateLang = (typeof TRANSLATE_LANGS)[number];

const ENDPOINT = "https://translation.googleapis.com/language/translate/v2";
const PROVIDER_TIMEOUT_MS = 8000;
const REDIS_TIMEOUT_MS = 400;
const CACHE_TTL_SECONDS = 60 * 60 * 24 * 30;
/** Google accepts up to 128 segments per request; stay under it and under the body-size limit. */
const MAX_SEGMENTS_PER_CALL = 100;
const MAX_CHARS_PER_CALL = 20000;
const LOCAL_CACHE_MAX = 5000;

const localCache = new Map<string, string>();

export function isTranslationConfigured() {
  return process.env.TRANSLATION_DISABLED !== "true";
}

function cacheKey(target: TranslateLang, text: string) {
  return `tr:v1:${target}:${createHash("sha256").update(text).digest("hex")}`;
}

function rememberLocally(key: string, value: string) {
  if (localCache.size >= LOCAL_CACHE_MAX) {
    const oldest = localCache.keys().next().value;
    if (oldest !== undefined) localCache.delete(oldest);
  }
  localCache.set(key, value);
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

async function redisGetMany(keys: string[]): Promise<(string | null)[]> {
  if (!keys.length || !isRedisEnabled() || !redis) return keys.map(() => null);
  try {
    const values = await withTimeout(redis.mget<(string | null)[]>(...keys), REDIS_TIMEOUT_MS);
    return values.map((v) => (typeof v === "string" ? v : v == null ? null : String(v)));
  } catch {
    return keys.map(() => null);
  }
}

async function redisSetMany(entries: [string, string][]) {
  if (!entries.length || !isRedisEnabled() || !redis) return;
  try {
    const pipeline = redis.pipeline();
    for (const [k, v] of entries) pipeline.set(k, v, { ex: CACHE_TTL_SECONDS });
    await withTimeout(pipeline.exec(), REDIS_TIMEOUT_MS * 2);
  } catch {
    // cache write is best-effort
  }
}

async function callGoogle(texts: string[], target: TranslateLang): Promise<string[]> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": process.env.GOOGLE_TRANSLATE_API_KEY as string,
    },
    // format "text": plain strings in, plain strings out (no HTML entities in the result).
    body: JSON.stringify({ q: texts, target, format: "text" }),
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`translation provider responded ${res.status}`);
  const json = (await res.json()) as { data?: { translations?: { translatedText?: string }[] } };
  const out = json.data?.translations ?? [];
  if (out.length !== texts.length) throw new Error("translation provider returned a different number of segments");
  return out.map((t, i) => (typeof t.translatedText === "string" && t.translatedText ? t.translatedText : texts[i]));
}

/* ───────────── MyMemory (free, keyless) ───────────── */

const MYMEMORY_ENDPOINT = "https://api.mymemory.translated.net/get";
/** MyMemory rejects queries over 500 bytes (Telugu/Hindi letters are 3 bytes each). */
const MYMEMORY_MAX_BYTES = 450;
const MYMEMORY_CONCURRENCY = 4;
const MYMEMORY_QUOTA_PAUSE_MS = 60 * 60 * 1000;
let myMemoryPausedUntil = 0;

function detectSource(text: string): TranslateLang {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return "en";
}

/** Break a long text into pieces under the byte limit, at line/sentence ends where possible. The pieces join back to the input. */
export function splitForMyMemory(text: string, maxBytes = MYMEMORY_MAX_BYTES): string[] {
  if (Buffer.byteLength(text) <= maxBytes) return [text];
  const pieces: string[] = [];
  let current = "";
  const push = (part: string) => {
    if (current && Buffer.byteLength(current + part) > maxBytes) {
      pieces.push(current);
      current = "";
    }
    current += part;
  };
  // Sentences (with their trailing whitespace), then words for a sentence that is still too long.
  for (const sentence of text.match(/[^.!?।\n]*[.!?।\n]*\s*/g) ?? [text]) {
    if (!sentence) continue;
    if (Buffer.byteLength(sentence) <= maxBytes) push(sentence);
    else for (const word of sentence.match(/\S+\s*/g) ?? [sentence]) push(word);
  }
  if (current) pieces.push(current);
  return pieces;
}

async function myMemoryRequest(text: string, source: TranslateLang, target: TranslateLang): Promise<string> {
  const params = new URLSearchParams({ q: text, langpair: `${source}|${target}` });
  if (process.env.MYMEMORY_EMAIL) params.set("de", process.env.MYMEMORY_EMAIL);
  const res = await fetch(`${MYMEMORY_ENDPOINT}?${params}`, { signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS) });
  const json = (await res.json().catch(() => null)) as {
    responseData?: { translatedText?: string };
    responseStatus?: number | string;
    quotaFinished?: boolean;
  } | null;
  const out = json?.responseData?.translatedText;
  if (res.status === 429 || json?.quotaFinished || Number(json?.responseStatus) === 429 || /MYMEMORY WARNING/i.test(out ?? "")) {
    myMemoryPausedUntil = Date.now() + MYMEMORY_QUOTA_PAUSE_MS;
    throw new Error("free translation quota used up for now");
  }
  if (!res.ok || Number(json?.responseStatus) !== 200 || typeof out !== "string" || !out) {
    throw new Error(`translation provider responded ${json?.responseStatus ?? res.status}`);
  }
  return out;
}

async function myMemoryTranslate(text: string, target: TranslateLang): Promise<string | null> {
  const source = detectSource(text);
  if (source === target) return text;
  try {
    let result = "";
    for (const piece of splitForMyMemory(text)) {
      const lead = piece.match(/^\s*/)?.[0] ?? "";
      const trail = piece.slice(lead.length).match(/\s*$/)?.[0] ?? "";
      const core = piece.slice(lead.length, piece.length - trail.length);
      result += lead + (core ? await myMemoryRequest(core, source, target) : "") + trail;
    }
    return result;
  } catch (e) {
    logger.error("translate_provider_failed", e instanceof Error ? e.message : e);
    return null;
  }
}

async function callMyMemory(texts: string[], target: TranslateLang): Promise<(string | null)[]> {
  const out: (string | null)[] = texts.map(() => null);
  let next = 0;
  const worker = async () => {
    while (next < texts.length && Date.now() >= myMemoryPausedUntil) {
      const i = next++;
      out[i] = await myMemoryTranslate(texts[i], target);
    }
  };
  await Promise.all(Array.from({ length: Math.min(MYMEMORY_CONCURRENCY, texts.length) }, worker));
  return out;
}

function chunk(texts: string[]): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  let chars = 0;
  for (const text of texts) {
    if (current.length && (current.length >= MAX_SEGMENTS_PER_CALL || chars + text.length > MAX_CHARS_PER_CALL)) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
    current.push(text);
    chars += text.length;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

/**
 * Translate each text into `target`. The result lines up with the input; an entry is `null` when that
 * text could not be translated (provider down or not configured) — show the original in that case.
 */
export async function translateTexts(texts: string[], target: TranslateLang): Promise<(string | null)[]> {
  const result: (string | null)[] = texts.map(() => null);
  const keys = texts.map((text) => cacheKey(target, text));

  const missing: number[] = [];
  texts.forEach((_, i) => {
    const hit = localCache.get(keys[i]);
    if (hit !== undefined) result[i] = hit;
    else missing.push(i);
  });
  if (!missing.length) return result;

  const fromRedis = await redisGetMany(missing.map((i) => keys[i]));
  const toFetch: number[] = [];
  missing.forEach((i, n) => {
    const hit = fromRedis[n];
    if (hit !== null) {
      result[i] = hit;
      rememberLocally(keys[i], hit);
    } else {
      toFetch.push(i);
    }
  });
  if (!toFetch.length || !isTranslationConfigured()) return result;

  // The same text can appear twice in one request — send it to the provider once.
  const unique = Array.from(new Set(toFetch.map((i) => texts[i])));
  const translated = new Map<string, string>();
  if (process.env.GOOGLE_TRANSLATE_API_KEY) {
    await Promise.all(
      chunk(unique).map(async (part) => {
        try {
          const out = await callGoogle(part, target);
          part.forEach((text, n) => translated.set(text, out[n]));
        } catch (e) {
          logger.error("translate_provider_failed", e instanceof Error ? e.message : e);
        }
      })
    );
  } else {
    const out = await callMyMemory(unique, target);
    unique.forEach((text, n) => {
      const value = out[n];
      if (value !== null) translated.set(text, value);
    });
  }

  const fresh: [string, string][] = [];
  for (const i of toFetch) {
    const out = translated.get(texts[i]);
    if (out === undefined) continue;
    result[i] = out;
    rememberLocally(keys[i], out);
    fresh.push([keys[i], out]);
  }
  await redisSetMany(fresh);
  return result;
}
