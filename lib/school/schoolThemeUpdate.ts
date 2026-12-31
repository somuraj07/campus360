import { z } from "zod";
import { Prisma } from "@prisma/client";
import { isDefaultThemeConfig, normalizeThemeConfig, type SchoolThemeConfig } from "./schoolTheme";
import { isAllowedSchoolLogoUrl } from "./schoolLogoUrl";

/** Request body for saving a school's appearance (Super Admin and School Admin routes). */
export const themeUpdateBodySchema = z.object({
  // Shape is enforced by normalizeThemeConfig (bad colours → null, bad options → defaults).
  theme: z.record(z.string(), z.unknown()).nullable().optional(),
  logoUrl: z
    .union([z.string(), z.null()])
    .optional()
    .refine((v) => v === undefined || v === null || v.trim() === "" || isAllowedSchoolLogoUrl(v), {
      message: "Upload the logo here instead of linking to another website",
    }),
});

export type ThemeUpdateBody = z.infer<typeof themeUpdateBodySchema>;

export const SCHOOL_THEME_SELECT = {
  id: true,
  name: true,
  logoUrl: true,
  themeConfig: true,
  themePrimary: true,
  themeAccent: true,
} as const;

type ThemeRow = { name: string; logoUrl: string | null; themeConfig: unknown; themePrimary: string | null; themeAccent: string | null };

export function storedThemeConfig(row: Pick<ThemeRow, "themeConfig" | "themePrimary" | "themeAccent">): SchoolThemeConfig {
  return normalizeThemeConfig(row.themeConfig, { primary: row.themePrimary, accent: row.themeAccent });
}

export function themeResponse(row: ThemeRow) {
  return { theme: storedThemeConfig(row), brand: { name: row.name, logoUrl: row.logoUrl ?? null } };
}

/**
 * Prisma update data for a validated body. Omitted fields stay unchanged; an all-default config
 * clears the column. `schoolCanEdit`, when given, overrides whatever the body says (School Admins
 * must not be able to change the Super Admin's access decision).
 */
export function buildThemeUpdateData(body: ThemeUpdateBody, opts: { schoolCanEdit?: boolean } = {}): Prisma.SchoolUpdateInput {
  const data: Prisma.SchoolUpdateInput = {};
  if (body.theme !== undefined) {
    const config = normalizeThemeConfig(body.theme);
    if (opts.schoolCanEdit !== undefined) config.schoolCanEdit = opts.schoolCanEdit;
    const isDefault = isDefaultThemeConfig(config);
    data.themeConfig = isDefault ? Prisma.DbNull : (config as unknown as Prisma.InputJsonValue);
    // Mirror the light brand colours into the simple columns (used by the schools list swatch).
    data.themePrimary = isDefault ? null : config.light.primary;
    data.themeAccent = isDefault ? null : config.light.accent;
  }
  if (body.logoUrl !== undefined) {
    const v = body.logoUrl?.trim();
    data.logoUrl = v ? v : null;
  }
  return data;
}
