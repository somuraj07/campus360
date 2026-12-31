"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useTheme } from "./ThemeContext";
import {
  DEFAULT_THEME_CONFIG,
  THEME_TOKEN_NAMES,
  normalizeThemeConfig,
  themeDataAttributes,
  themeTokens,
  type SchoolThemeConfig,
} from "@/lib/school/schoolTheme";

export type SchoolBrand = { name: string | null; logoUrl: string | null; showSchoolBrand: boolean };
type Stored = { theme: SchoolThemeConfig; brand: { name: string | null; logoUrl: string | null } };

const NO_BRAND: SchoolBrand = { name: null, logoUrl: null, showSchoolBrand: false };
const STORAGE_PREFIX = "campus360-school-appearance:";
const DATA_ATTRS = ["data-sidebar-style", "data-card-style", "data-backdrop"] as const;

/** Fired after a Super Admin saves a school's appearance so an open tab can refresh without reload. */
export const SCHOOL_THEME_CHANGED_EVENT = "campus360:school-theme-changed";

const SchoolBrandContext = createContext<SchoolBrand>(NO_BRAND);
export const useSchoolBrand = () => useContext(SchoolBrandContext);

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function readCached(key: string): Stored | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Stored>;
    return {
      theme: normalizeThemeConfig(v.theme),
      brand: { name: typeof v.brand?.name === "string" ? v.brand.name : null, logoUrl: typeof v.brand?.logoUrl === "string" ? v.brand.logoUrl : null },
    };
  } catch {
    return null;
  }
}

function writeCached(key: string, value: Stored) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    /* private mode / storage full — still applies for this page view */
  }
}

/**
 * Applies the signed-in user's school appearance to the whole portal: overrides the design tokens
 * (CSS variables) and sets data-* style switches on <html>, and shares the school's name/logo with
 * the sidebar. School Admin, Teacher, Chairman and Parent get their school's look; Super Admin
 * always keeps the platform look. The last appearance seen is cached so pages don't flash the
 * default first. Uses CSSOM / attributes (no <style> tag), so the nonce-based CSP is unaffected.
 */
export function SchoolBrandProvider({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const { theme: mode } = useTheme();
  const role = session?.user?.role;
  const isSchoolUser = Boolean(role && role !== "SUPERADMIN");
  // Parents' tokens may not carry schoolId; key their cache by user so it still avoids the flash.
  const cacheKey = isSchoolUser ? (session?.user?.schoolId ?? session?.user?.id ?? null) : null;

  const [stored, setStored] = useState<Stored>({ theme: DEFAULT_THEME_CONFIG, brand: { name: null, logoUrl: null } });

  useIsoLayoutEffect(() => {
    if (!cacheKey) {
      setStored({ theme: DEFAULT_THEME_CONFIG, brand: { name: null, logoUrl: null } });
      return;
    }
    const cached = readCached(cacheKey);
    if (cached) setStored(cached);
  }, [cacheKey]);

  useEffect(() => {
    if (status !== "authenticated" || !cacheKey) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/school/theme", { credentials: "include", cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as Partial<Stored>;
        const next: Stored = {
          theme: normalizeThemeConfig(data.theme),
          brand: {
            name: typeof data.brand?.name === "string" ? data.brand.name : null,
            logoUrl: typeof data.brand?.logoUrl === "string" ? data.brand.logoUrl : null,
          },
        };
        if (cancelled) return;
        setStored(next);
        writeCached(cacheKey, next);
      } catch {
        /* keep whatever is applied */
      }
    };
    void load();
    const onChanged = () => void load();
    window.addEventListener(SCHOOL_THEME_CHANGED_EVENT, onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(SCHOOL_THEME_CHANGED_EVENT, onChanged);
    };
  }, [status, cacheKey]);

  // Apply for the current light/dark mode; re-runs when the user toggles the theme.
  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    const clear = () => {
      for (const name of THEME_TOKEN_NAMES) root.style.removeProperty(name);
      for (const attr of DATA_ATTRS) root.removeAttribute(attr);
    };
    clear();
    for (const [name, value] of Object.entries(themeTokens(stored.theme, mode))) root.style.setProperty(name, value);
    for (const [attr, value] of Object.entries(themeDataAttributes(stored.theme))) root.setAttribute(attr, value);
    return clear;
  }, [stored.theme, mode]);

  const brand: SchoolBrand = {
    name: stored.brand.name,
    logoUrl: stored.brand.logoUrl,
    showSchoolBrand: isSchoolUser && stored.theme.showSchoolBrand && Boolean(stored.brand.name),
  };

  return <SchoolBrandContext.Provider value={brand}>{children}</SchoolBrandContext.Provider>;
}
