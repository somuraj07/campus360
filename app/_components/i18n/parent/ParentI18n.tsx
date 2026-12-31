"use client";

/**
 * Parent-portal translations (English / తెలుగు / हिंदी).
 *
 * - `en.ts` is the source of truth; `te.ts` and `hi.ts` are typed `Record<MsgKey, string>`, so tsc fails
 *   if a key is missing from either.
 * - The choice is remembered per device (localStorage) and applied to <html lang>.
 * - Outside the provider, `useParentT()` falls back to English, so shared components can call it safely.
 * - Text written by people (circular bodies, homework descriptions, chat messages, names) and screens
 *   without dictionary entries are machine-translated on the page by `AutoTranslate.tsx`.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Languages } from "lucide-react";
import { en, type MsgKey } from "./en";
import { te } from "./te";
import { hi } from "./hi";
import { AutoTranslate } from "./AutoTranslate";

export type ParentLang = "en" | "te" | "hi";
export type { MsgKey };

const DICTS: Record<ParentLang, Record<MsgKey, string>> = { en, te, hi };
const DATE_LOCALES: Record<ParentLang, string> = { en: "en-IN", te: "te-IN", hi: "hi-IN" };
export const LANG_OPTIONS: { value: ParentLang; label: string; short: string }[] = [
  { value: "en", label: "English", short: "EN" },
  { value: "te", label: "తెలుగు", short: "తె" },
  { value: "hi", label: "हिंदी", short: "हि" },
];

const STORAGE_KEY = "campus360.parentLang";

type Vars = Record<string, string | number>;
type Ctx = {
  lang: ParentLang;
  setLang: (l: ParentLang) => void;
  t: (key: MsgKey, vars?: Vars) => string;
  /** BCP-47 locale for toLocaleDateString etc. */
  locale: string;
};

function format(template: string, vars?: Vars) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

function translate(lang: ParentLang, key: MsgKey, vars?: Vars) {
  return format(DICTS[lang][key] ?? en[key] ?? key, vars);
}

const ParentI18nContext = createContext<Ctx | null>(null);

export function ParentI18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<ParentLang>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "te" || saved === "hi" || saved === "en") setLangState(saved);
    } catch {
      // storage blocked (private mode) — stay on English
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = "en";
    };
  }, [lang]);

  const setLang = useCallback((l: ParentLang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<Ctx>(
    () => ({ lang, setLang, t: (key, vars) => translate(lang, key, vars), locale: DATE_LOCALES[lang] }),
    [lang, setLang]
  );

  return (
    <ParentI18nContext.Provider value={value}>
      <AutoTranslate lang={lang} />
      {children}
    </ParentI18nContext.Provider>
  );
}

const FALLBACK: Ctx = {
  lang: "en",
  setLang: () => undefined,
  t: (key, vars) => translate("en", key, vars),
  locale: "en-IN",
};

export function useParentT(): Ctx {
  return useContext(ParentI18nContext) ?? FALLBACK;
}

/** Compact switcher for the header: globe icon + current script; opens a 3-option menu. */
export function ParentLanguageSwitcher() {
  const { lang, setLang, t } = useParentT();
  const [open, setOpen] = useState(false);
  const current = LANG_OPTIONS.find((o) => o.value === lang) ?? LANG_OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("lang.choose")}
        title={t("lang.choose")}
        className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-fg-muted transition hover:bg-elev-2 hover:text-fg"
      >
        <Languages size={18} />
        <span className="text-[13px] font-semibold">{current.short}</span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1.5 w-44 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-pop"
          onClick={(e) => e.stopPropagation()}
        >
          <p className="px-3 pb-1 pt-2 text-[11px] font-medium text-fg-subtle">{t("lang.choose")}</p>
          {LANG_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="menuitemradio"
              aria-checked={o.value === lang}
              onClick={() => {
                setLang(o.value);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[15px] transition ${
                o.value === lang ? "bg-primary/10 font-semibold text-primary" : "text-fg hover:bg-elev-2"
              }`}
            >
              {o.label}
              {o.value === lang && <span aria-hidden>✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
