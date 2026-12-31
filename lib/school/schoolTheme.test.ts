import {
  DEFAULT_THEME_CONFIG,
  THEME_TOKEN_NAMES,
  contrastRatio,
  isDefaultThemeConfig,
  normalizeHex,
  normalizeThemeConfig,
  previewTokens,
  readableOn,
  themeTokens,
  type SchoolThemeConfig,
} from "./schoolTheme";

const withColours = (light: Partial<SchoolThemeConfig["light"]>, dark: Partial<SchoolThemeConfig["dark"]> = {}): SchoolThemeConfig => ({
  ...DEFAULT_THEME_CONFIG,
  light: { ...DEFAULT_THEME_CONFIG.light, ...light },
  dark: { ...DEFAULT_THEME_CONFIG.dark, ...dark },
});

describe("normalizeHex", () => {
  it("accepts 3- and 6-digit hex with or without #", () => {
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
    expect(normalizeHex("abc")).toBe("#aabbcc");
    expect(normalizeHex(" #1E3A5F ")).toBe("#1e3a5f");
  });

  it("rejects anything that isn't a hex colour", () => {
    for (const bad of ["", "red", "#12345", "#gggggg", "url(x)", "#1e3a5f;color:red", null, 42, undefined]) {
      expect(normalizeHex(bad)).toBeNull();
    }
  });
});

describe("readableOn", () => {
  it("picks white on dark colours and dark ink on light ones", () => {
    expect(readableOn("#1e3a5f")).toBe("#ffffff");
    expect(readableOn("#fde047")).not.toBe("#ffffff");
  });
});

describe("normalizeThemeConfig", () => {
  it("returns the default config for junk input", () => {
    expect(normalizeThemeConfig(null)).toEqual(DEFAULT_THEME_CONFIG);
    expect(normalizeThemeConfig("x")).toEqual(DEFAULT_THEME_CONFIG);
    expect(isDefaultThemeConfig(normalizeThemeConfig({}))).toBe(true);
  });

  it("keeps valid values, drops bad colours, unknown keys and bad enum values", () => {
    const c = normalizeThemeConfig({
      light: { primary: "#7C3AED", accent: "red", sidebar: "abc", evil: "#000000" },
      dark: { background: "#0a0a0a" },
      sidebarStyle: "glass",
      cardStyle: "neon",
      radius: "round",
      backdrop: "mesh",
      showSchoolBrand: "yes",
      extra: { hack: true },
    });
    expect(c.light).toEqual({ primary: "#7c3aed", accent: null, sidebar: "#aabbcc", background: null, surface: null, text: null });
    expect(c.dark.background).toBe("#0a0a0a");
    expect(c.sidebarStyle).toBe("glass");
    expect(c.cardStyle).toBe("solid");
    expect(c.radius).toBe("round");
    expect(c.backdrop).toBe("mesh");
    expect(c.showSchoolBrand).toBe(false);
    expect(c.schoolCanEdit).toBe(true);
    expect(Object.keys(c)).not.toContain("extra");
  });

  it("only locks school editing when explicitly set to false", () => {
    expect(normalizeThemeConfig({ schoolCanEdit: false }).schoolCanEdit).toBe(false);
    expect(normalizeThemeConfig({ schoolCanEdit: "no" }).schoolCanEdit).toBe(true);
    expect(isDefaultThemeConfig(normalizeThemeConfig({ schoolCanEdit: false }))).toBe(false);
  });

  it("falls back to the legacy primary/accent columns", () => {
    const c = normalizeThemeConfig(null, { primary: "#14532D", accent: "#eab308" });
    expect(c.light.primary).toBe("#14532d");
    expect(c.light.accent).toBe("#eab308");
  });
});

describe("themeTokens", () => {
  it("overrides nothing for the default config", () => {
    expect(themeTokens(DEFAULT_THEME_CONFIG, "light")).toEqual({});
    expect(themeTokens(DEFAULT_THEME_CONFIG, "dark")).toEqual({});
  });

  it("keeps a pale primary readable on white cards, and the sidebar dark enough for white text", () => {
    const t = themeTokens(withColours({ primary: "#7dd3fc" }), "light");
    expect(contrastRatio(t["--primary"], "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t["--primary"], t["--on-primary"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t["--sidebar"], t["--sidebar-fg"])).toBeGreaterThanOrEqual(7);
  });

  it("carries the light brand colour into dark mode, lifted for the dark canvas", () => {
    const t = themeTokens(withColours({ primary: "#14532d" }), "dark");
    expect(contrastRatio(t["--primary"], "#0b1220")).toBeGreaterThanOrEqual(6);
  });

  it("uses an explicit dark colour instead of the light one", () => {
    const t = themeTokens(withColours({ primary: "#14532d" }, { primary: "#facc15" }), "dark");
    expect(t["--primary"]).toBe("#facc15");
  });

  it("derives readable text tokens from custom background, cards and text", () => {
    const t = themeTokens(withColours({ background: "#fdf6e3", surface: "#fffaf0", text: "#a3a3a3" }), "light");
    expect(t["--canvas"]).toBe("#fdf6e3");
    expect(t["--surface"]).toBe("#fffaf0");
    // A too-pale text colour is darkened until it reads on the cards.
    expect(contrastRatio(t["--fg"], "#fffaf0")).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(t["--fg-subtle"], "#fffaf0")).toBeGreaterThanOrEqual(4.5);
  });

  it("switches sidebar text to dark ink on a light sidebar", () => {
    const t = themeTokens(withColours({ sidebar: "#f8fafc" }), "light");
    expect(t["--sidebar-fg"]).not.toBe("#ffffff");
    expect(contrastRatio(t["--sidebar"], t["--sidebar-fg"])).toBeGreaterThanOrEqual(4.5);
  });

  it("sets corner radius tokens for sharp/round and none for default", () => {
    expect(themeTokens({ ...DEFAULT_THEME_CONFIG, radius: "round" }, "light")["--radius-2xl"]).toBe("1.5rem");
    expect(themeTokens({ ...DEFAULT_THEME_CONFIG, radius: "sharp" }, "light")["--radius-2xl"]).toBe("0.5rem");
  });

  it("only ever sets tokens listed in THEME_TOKEN_NAMES", () => {
    const names = new Set(THEME_TOKEN_NAMES);
    const full = withColours(
      { primary: "#7c3aed", accent: "#f97316", sidebar: "#ffffff", background: "#f5f3ff", surface: "#ffffff", text: "#1e1b4b" },
      { background: "#0f0a1e", surface: "#1a1333", text: "#ede9fe", sidebar: "#140d26" }
    );
    for (const mode of ["light", "dark"] as const) {
      for (const key of Object.keys(themeTokens({ ...full, radius: "round" }, mode))) expect(names.has(key)).toBe(true);
    }
  });
});

describe("previewTokens", () => {
  it("always returns a complete token set", () => {
    const t = previewTokens(DEFAULT_THEME_CONFIG, "dark");
    for (const key of ["--canvas", "--surface", "--fg", "--primary", "--accent", "--sidebar", "--sidebar-fg"]) {
      expect(t[key as `--${string}`]).toMatch(/^(#|rgba)/);
    }
  });
});
