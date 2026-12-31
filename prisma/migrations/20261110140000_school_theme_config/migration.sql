-- Full per-school appearance config set by a Super Admin (colours for light + dark, styles, branding).
-- NULL = platform default. Contents are validated by the app (lib/school/schoolTheme.ts); the CHECK only
-- guarantees a small JSON object so nothing else can end up in the column.
ALTER TABLE "School" ADD COLUMN IF NOT EXISTS "themeConfig" JSONB;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'School_themeConfig_shape_check') THEN
    ALTER TABLE "School" ADD CONSTRAINT "School_themeConfig_shape_check"
      CHECK ("themeConfig" IS NULL OR (jsonb_typeof("themeConfig") = 'object' AND pg_column_size("themeConfig") < 8192));
  END IF;
END
$$;
