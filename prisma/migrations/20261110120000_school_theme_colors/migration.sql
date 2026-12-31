-- Per-school brand colours chosen by a Super Admin. NULL means the default theme.
-- Stored as lower-case "#rrggbb"; the CHECK keeps anything else (CSS injection, names) out of the table.
ALTER TABLE "School" ADD COLUMN IF NOT EXISTS "themePrimary" TEXT;
ALTER TABLE "School" ADD COLUMN IF NOT EXISTS "themeAccent" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'School_themePrimary_hex_check') THEN
    ALTER TABLE "School" ADD CONSTRAINT "School_themePrimary_hex_check" CHECK ("themePrimary" IS NULL OR "themePrimary" ~ '^#[0-9a-f]{6}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'School_themeAccent_hex_check') THEN
    ALTER TABLE "School" ADD CONSTRAINT "School_themeAccent_hex_check" CHECK ("themeAccent" IS NULL OR "themeAccent" ~ '^#[0-9a-f]{6}$');
  END IF;
END
$$;
