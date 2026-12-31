/**
 * Per-school appearance ("brand studio").
 *
 * A Super Admin customises, per school:
 *  - six colours — primary, accent, sidebar, page background, cards, text — separately for the
 *    light and the dark theme (dark colours left empty are derived automatically from the light ones);
 *  - styles — sidebar (solid / glass), cards (solid / glass / outline / flat), corners, page backdrop;
 *  - branding — show the school's own logo and name in the sidebar instead of the platform's.
 *
 * Everything the design tokens in app/globals.css need (hover shades, text-on-colour, muted text,
 * borders, sidebar text…) is derived here, with contrast guarantees, so no combination a Super Admin
 * picks can make the portal unreadable.
 *
 * Pure functions only — shared by the API (validation) and the browser (applying tokens).
 */

export const COLOUR_ROLES = ["primary", "accent", "sidebar", "background", "surface", "text"] as const;
export type ColourRole = (typeof COLOUR_ROLES)[number];
export type Palette = Record<ColourRole, string | null>;
export type ThemeMode = "light" | "dark";

export const SIDEBAR_STYLES = ["solid", "glass"] as const;
export const CARD_STYLES = ["solid", "glass", "outline", "flat"] as const;
export const RADIUS_STYLES = ["sharp", "default", "round"] as const;
export const BACKDROP_STYLES = ["plain", "soft", "mesh"] as const;

export type SchoolThemeConfig = {
  light: Palette;
  /** null entries follow the light palette automatically. */
  dark: Palette;
  sidebarStyle: (typeof SIDEBAR_STYLES)[number];
  cardStyle: (typeof CARD_STYLES)[number];
  radius: (typeof RADIUS_STYLES)[number];
  backdrop: (typeof BACKDROP_STYLES)[number];
  /** Sidebar header shows the school's logo + name instead of the platform logo. */
  showSchoolBrand: boolean;
  /** Whether the school's own admins may change this from their Settings page. Only a Super Admin can change it. */
  schoolCanEdit: boolean;
};

const EMPTY_PALETTE: Palette = { primary: null, accent: null, sidebar: null, background: null, surface: null, text: null };

export const DEFAULT_THEME_CONFIG: SchoolThemeConfig = {
  light: { ...EMPTY_PALETTE },
  dark: { ...EMPTY_PALETTE },
  sidebarStyle: "solid",
  cardStyle: "solid",
  radius: "default",
  backdrop: "plain",
  showSchoolBrand: false,
  schoolCanEdit: true,
};

/** The platform defaults, mirroring app/globals.css (used for previews and as fallbacks). */
export const BASE_COLOURS: Record<ThemeMode, Record<ColourRole, string>> = {
  light: { primary: "#1e3a5f", accent: "#d4af37", sidebar: "#1e3a5f", background: "#f6f8fb", surface: "#ffffff", text: "#172b45" },
  dark: { primary: "#38bdf8", accent: "#d4af37", sidebar: "#0e182a", background: "#0b1220", surface: "#111b2e", text: "#e6edf7" },
};

/** @deprecated name kept for older call sites — the light primary/accent defaults. */
export const DEFAULT_SCHOOL_THEME = { primary: BASE_COLOURS.light.primary, accent: BASE_COLOURS.light.accent } as const;

/* ─────────────────────────── Colour maths ─────────────────────────── */

const HEX_RE = /^#([0-9a-f]{6})$/i;

/** Accepts "#abc", "abc", "#aabbcc" or "aabbcc"; returns lower-case "#aabbcc", or null if not a colour. */
export function normalizeHex(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let v = input.trim().toLowerCase();
  if (!v) return null;
  if (!v.startsWith("#")) v = `#${v}`;
  if (/^#[0-9a-f]{3}$/.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  return HEX_RE.test(v) ? v : null;
}

type Rgb = { r: number; g: number; b: number };

function toRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function toHex({ r, g, b }: Rgb): string {
  const c = (x: number) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Mix `hex` toward `target` by `amount` (0–1). */
export function mix(hex: string, target: string, amount: number): string {
  const a = toRgb(hex);
  const b = toRgb(target);
  return toHex({ r: a.r + (b.r - a.r) * amount, g: a.g + (b.g - a.g) * amount, b: a.b + (b.b - a.b) * amount });
}

const darken = (hex: string, amount: number) => mix(hex, "#000000", amount);
const lighten = (hex: string, amount: number) => mix(hex, "#ffffff", amount);

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = toRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** WCAG relative luminance (0 = black, 1 = white). */
export function luminance(hex: string): number {
  const { r, g, b } = toRgb(hex);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

const DARK_INK = "#172b45";
const WHITE = "#ffffff";

const isLight = (hex: string) => luminance(hex) > 0.35;

/** White or dark ink — whichever reads better on `bg`. */
export function readableOn(bg: string): string {
  return contrastRatio(bg, WHITE) >= contrastRatio(bg, DARK_INK) ? WHITE : DARK_INK;
}

/** Push `hex` away from `bg` (darker on light backgrounds, lighter on dark ones) until it reaches `ratio`. */
export function ensureContrast(hex: string, bg: string, ratio: number): string {
  const dir = isLight(bg) ? darken : lighten;
  let out = hex;
  for (let i = 0; i < 24 && contrastRatio(out, bg) < ratio; i++) out = dir(out, 0.08);
  return out;
}

/* ─────────────────────────── Config ─────────────────────────── */

function pickEnum<T extends readonly string[]>(options: T, value: unknown, fallback: T[number]): T[number] {
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T[number]) : fallback;
}

function normalizePalette(raw: unknown): Palette {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out = { ...EMPTY_PALETTE };
  for (const role of COLOUR_ROLES) out[role] = normalizeHex(src[role]);
  return out;
}

/**
 * Turn anything (stored JSON, a request body) into a valid config. Unknown keys are dropped, bad
 * colours become null, bad enum values fall back to defaults. `legacy` = the older themePrimary /
 * themeAccent columns, used when no config has been saved yet.
 */
export function normalizeThemeConfig(raw: unknown, legacy?: { primary?: unknown; accent?: unknown }): SchoolThemeConfig {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const light = normalizePalette(src.light);
  if (legacy) {
    light.primary = light.primary ?? normalizeHex(legacy.primary);
    light.accent = light.accent ?? normalizeHex(legacy.accent);
  }
  return {
    light,
    dark: normalizePalette(src.dark),
    sidebarStyle: pickEnum(SIDEBAR_STYLES, src.sidebarStyle, "solid"),
    cardStyle: pickEnum(CARD_STYLES, src.cardStyle, "solid"),
    radius: pickEnum(RADIUS_STYLES, src.radius, "default"),
    backdrop: pickEnum(BACKDROP_STYLES, src.backdrop, "plain"),
    showSchoolBrand: src.showSchoolBrand === true,
    schoolCanEdit: src.schoolCanEdit !== false,
  };
}

export function isDefaultThemeConfig(c: SchoolThemeConfig): boolean {
  return (
    COLOUR_ROLES.every((r) => !c.light[r] && !c.dark[r]) &&
    c.sidebarStyle === "solid" &&
    c.cardStyle === "solid" &&
    c.radius === "default" &&
    c.backdrop === "plain" &&
    !c.showSchoolBrand &&
    c.schoolCanEdit
  );
}

/* ─────────────────────────── Tokens ─────────────────────────── */

export type ThemeTokens = Record<`--${string}`, string>;

const RADIUS_TOKENS: Record<SchoolThemeConfig["radius"], ThemeTokens> = {
  sharp: { "--radius-lg": "0.25rem", "--radius-xl": "0.375rem", "--radius-2xl": "0.5rem", "--radius-3xl": "0.625rem" },
  default: {},
  round: { "--radius-lg": "0.75rem", "--radius-xl": "1rem", "--radius-2xl": "1.5rem", "--radius-3xl": "2rem" },
};

/** The colours actually used for `mode`: explicit ones, else (dark only) derived from light, else null. */
export function resolvePalette(c: SchoolThemeConfig, mode: ThemeMode): Palette {
  if (mode === "light") return { ...c.light };
  const out = { ...c.dark };
  // Brand colours carry over to dark mode (lifted for readability below); neutrals stay platform dark.
  if (!out.primary && c.light.primary) out.primary = c.light.primary;
  if (!out.accent && c.light.accent) out.accent = c.light.accent;
  return out;
}

function neutralTokens(background: string, surface: string, text: string): ThemeTokens {
  const fg = ensureContrast(ensureContrast(text, surface, 7), background, 7);
  const subtle = ensureContrast(mix(fg, surface, 0.45), surface, 4.5);
  return {
    "--canvas": background,
    "--surface": surface,
    "--elev-1": surface,
    "--elev-2": mix(surface, fg, 0.04),
    "--elev-3": mix(surface, fg, 0.09),
    "--well": mix(background, fg, 0.03),
    "--fg": fg,
    "--fg-muted": ensureContrast(mix(fg, surface, 0.28), surface, 5.5),
    "--fg-subtle": subtle,
    "--fg-faint": mix(fg, surface, 0.6),
    "--line-subtle": mix(surface, fg, 0.06),
    "--line": mix(surface, fg, 0.11),
    "--line-strong": mix(surface, fg, 0.2),
    "--background": background,
    "--foreground": fg,
  };
}

function sidebarTokens(sidebar: string, primary: string | null, mode: ThemeMode): ThemeTokens {
  const fg = readableOn(sidebar);
  return {
    "--sidebar": sidebar,
    "--sidebar-fg": fg,
    "--sidebar-muted": rgba(fg, fg === WHITE ? 0.68 : 0.7),
    "--sidebar-line": rgba(fg, 0.1),
    "--sidebar-hover": rgba(fg, 0.07),
    "--sidebar-active": mode === "dark" && primary ? rgba(primary, 0.16) : rgba(fg, 0.12),
    "--sidebar-danger": isLight(sidebar) ? "#b91c1c" : "#fecaca",
  };
}

/**
 * CSS custom properties to override for one school and theme mode. Only groups the school actually
 * customised are returned, so an untouched area keeps the hand-tuned platform values.
 */
export function themeTokens(c: SchoolThemeConfig, mode: ThemeMode): ThemeTokens {
  const p = resolvePalette(c, mode);
  const base = BASE_COLOURS[mode];
  const tokens: ThemeTokens = { ...RADIUS_TOKENS[c.radius] };

  const neutralsCustom = Boolean(p.background || p.surface || p.text);
  const background = p.background ?? base.background;
  const surface = p.surface ?? base.surface;
  if (neutralsCustom) Object.assign(tokens, neutralTokens(background, surface, p.text ?? base.text));

  if (p.primary) {
    // Primary doubles as link/active text on cards, so keep it readable against them.
    const target = mode === "light" ? 4.5 : 6;
    const primary = ensureContrast(ensureContrast(p.primary, surface, target), background, target);
    tokens["--primary"] = primary;
    tokens["--primary-hover"] = isLight(surface) ? darken(primary, 0.15) : lighten(primary, 0.2);
    tokens["--on-primary"] = readableOn(primary);
    tokens["--secondary-fg"] = primary;
  }

  if (p.accent) {
    tokens["--accent"] = p.accent;
    tokens["--on-accent"] = readableOn(p.accent);
    tokens["--accent-fg"] = ensureContrast(p.accent, surface, mode === "light" ? 4.5 : 6);
  }

  // Sidebar: explicit colour, else a shade of the brand primary (light: deep enough for white text;
  // dark: a near-black tint of the brand), else platform default.
  const explicitSidebar = p.sidebar;
  const derivedSidebar = p.primary
    ? mode === "light"
      ? ensureContrast(p.primary, WHITE, 7)
      : mix(darken(p.primary, 0.55), base.background, 0.6)
    : null;
  const sidebar = explicitSidebar ?? derivedSidebar;
  if (sidebar) Object.assign(tokens, sidebarTokens(sidebar, tokens["--primary"] ?? null, mode));

  return tokens;
}

/** Full token set (platform defaults + overrides) — for rendering a self-contained preview. */
export function previewTokens(c: SchoolThemeConfig, mode: ThemeMode): ThemeTokens {
  const base = BASE_COLOURS[mode];
  return {
    ...neutralTokens(base.background, base.surface, base.text),
    "--primary": base.primary,
    "--primary-hover": mode === "light" ? "#152c4a" : "#7dd3fc",
    "--on-primary": readableOn(base.primary),
    "--accent": base.accent,
    "--accent-fg": mode === "light" ? "#96750f" : "#e5c55a",
    "--on-accent": DARK_INK,
    ...sidebarTokens(base.sidebar, null, mode),
    ...themeTokens(c, mode),
  };
}

/** Every token `themeTokens` may set — cleared before re-applying, and when a school resets. */
export const THEME_TOKEN_NAMES: readonly string[] = Array.from(
  new Set([
    ...Object.keys(neutralTokens("#ffffff", "#ffffff", "#000000")),
    ...Object.keys(sidebarTokens("#000000", null, "light")),
    ...Object.keys(RADIUS_TOKENS.sharp),
    "--primary",
    "--primary-hover",
    "--on-primary",
    "--secondary-fg",
    "--accent",
    "--on-accent",
    "--accent-fg",
  ])
);

/** data-* attributes on <html> (or a preview container) that switch the style rules in globals.css. */
export function themeDataAttributes(c: SchoolThemeConfig): Record<string, string> {
  return {
    "data-sidebar-style": c.sidebarStyle,
    "data-card-style": c.cardStyle,
    "data-backdrop": c.backdrop,
  };
}
