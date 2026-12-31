/**
 * Decides which on-screen strings the parent portal sends for machine translation
 * (see `AutoTranslate.tsx`). Pure functions, no DOM — covered by `autoTranslateRules.test.ts`.
 */

export type AutoTranslateLang = "en" | "te" | "hi";

const TELUGU = /[ఀ-౿]/;
const DEVANAGARI = /[ऀ-ॿ]/;
const LATIN_WORD = /[A-Za-z]{2,}/;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL = /^(https?:\/\/|www\.)\S+$/i;
/** Reference numbers, admission numbers, receipt ids: one token of capitals/digits/separators with a digit. */
const CODE = /^(?=.*\d)[A-Z0-9][A-Z0-9/\\\-_.#:]*$/;
/** Avatar initials, grades, sections, roman-numeral classes, and abbreviations such as PDF or ID. */
const SHORT_CAPS = /^[A-Z]{1,3}$/;
const FILE_NAME = /^\S+\.[A-Za-z0-9]{2,5}$/;

/**
 * True when `text` is written in a language other than the one the parent picked and is worth
 * translating. Emails, links, codes, file names and bare numbers are always left exactly as they are.
 */
export function needsTranslation(text: string, lang: AutoTranslateLang): boolean {
  const s = text.trim();
  if (s.length < 2) return false;
  if (EMAIL.test(s) || URL.test(s) || CODE.test(s) || SHORT_CAPS.test(s) || FILE_NAME.test(s)) return false;

  if (lang === "en") return TELUGU.test(s) || DEVANAGARI.test(s);

  const own = lang === "te" ? TELUGU : DEVANAGARI;
  const otherIndic = lang === "te" ? DEVANAGARI : TELUGU;
  // Already in the chosen script (the portal's own dictionary text, or something a person wrote in
  // it, possibly with a few English words mixed in) — leave it alone.
  if (own.test(s)) return false;
  return LATIN_WORD.test(s) || otherIndic.test(s);
}

/** Split off surrounding whitespace so the layout's own spacing survives the round trip. */
export function splitWhitespace(text: string): { lead: string; core: string; trail: string } {
  const lead = text.match(/^\s*/)?.[0] ?? "";
  const rest = text.slice(lead.length);
  const trail = rest.match(/\s*$/)?.[0] ?? "";
  return { lead, core: rest.slice(0, rest.length - trail.length), trail };
}
