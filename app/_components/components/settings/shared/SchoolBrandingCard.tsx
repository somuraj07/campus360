"use client";

import { useEffect, useState } from "react";
import { Lock, Paintbrush } from "lucide-react";
import { BASE_COLOURS, normalizeThemeConfig, type SchoolThemeConfig } from "@/lib/school/schoolTheme";
import { SCHOOL_THEME_CHANGED_EVENT } from "../../../context/SchoolBrandContext";
import { BrandStudio } from "../../common/brand-studio/BrandStudio";
import { btnClass } from "../../common/ui";
import { CardTitle } from "../SettingsPrimitives";
import { CARD_BODY_CLASS, CARD_CLASS, CARD_HEADER_CLASS } from "../portalSettingsTypes";

const STYLE_LABEL: Record<string, string> = {
  solid: "Solid",
  glass: "Glass",
  outline: "Outline",
  flat: "Flat",
};

/**
 * School Admin settings: open the Brand studio for their own school. Read-only when a Super Admin
 * has locked the school's appearance.
 */
export function SchoolBrandingCard() {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<SchoolThemeConfig | null>(null);
  const [school, setSchool] = useState<{ name: string; logoUrl: string | null }>({ name: "Your school", logoUrl: null });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/school/theme", { credentials: "include", cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as { theme?: unknown; brand?: { name?: string | null; logoUrl?: string | null } };
        if (cancelled || !res.ok) return;
        setConfig(normalizeThemeConfig(data.theme));
        setSchool({ name: data.brand?.name || "Your school", logoUrl: data.brand?.logoUrl ?? null });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const primary = config?.light.primary ?? BASE_COLOURS.light.primary;
  const accent = config?.light.accent ?? BASE_COLOURS.light.accent;
  const locked = config ? !config.schoolCanEdit : false;

  return (
    <div className={CARD_CLASS}>
      <div className={CARD_HEADER_CLASS}>
        <CardTitle icon={<Paintbrush />} title="School branding" subtitle="Colours, sidebar, cards and logo for everyone in your school" />
      </div>
      <div className={CARD_BODY_CLASS}>
        {loading ? (
          <p className="text-sm text-fg-subtle">Loading…</p>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-line" aria-hidden>
                <span className="w-1/3" style={{ background: config?.light.sidebar ?? primary }} />
                <span className="flex flex-1 flex-col justify-center gap-1.5 bg-surface px-2">
                  <span className="h-1.5 rounded-full" style={{ background: primary }} />
                  <span className="h-1.5 w-2/3 rounded-full" style={{ background: accent }} />
                </span>
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-fg">{school.name}</p>
                <p className="text-xs text-fg-subtle">
                  {config ? `${STYLE_LABEL[config.cardStyle]} cards · ${config.sidebarStyle === "glass" ? "glass" : "solid"} sidebar` : "Platform look"}
                  {config?.showSchoolBrand ? " · school logo in sidebar" : ""}
                </p>
              </div>
            </div>

            {locked ? (
              <p className="flex items-start gap-2 rounded-xl bg-elev-2 px-3 py-2.5 text-sm text-fg-muted">
                <Lock size={15} className="mt-0.5 shrink-0" />
                Your platform administrator manages your school&apos;s appearance. Contact them to change it.
              </p>
            ) : (
              <button type="button" onClick={() => setOpen(true)} className={btnClass("primary")}>
                <Paintbrush size={16} />
                Customise appearance
              </button>
            )}
            <p className="text-xs text-fg-subtle">Applies to School Admin, Teacher, Chairman and Parent portals, in light and dark mode.</p>
          </>
        )}
      </div>

      {open && config ? (
        <BrandStudio
          school={{ id: "mine", name: school.name }}
          endpoint="/api/school/theme"
          onClose={() => setOpen(false)}
          onSaved={(c, logoUrl) => {
            setConfig(c);
            setSchool((s) => ({ ...s, logoUrl }));
            // Repaint this portal right away (SchoolBrandProvider re-fetches on this event).
            window.dispatchEvent(new Event(SCHOOL_THEME_CHANGED_EVENT));
          }}
        />
      ) : null}
    </div>
  );
}
