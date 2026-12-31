"use client";

import { useState } from "react";
import { Paintbrush } from "lucide-react";
import { BASE_COLOURS, type SchoolThemeConfig } from "@/lib/school/schoolTheme";
import { btnClass } from "../ui";
import { BrandStudio } from "../../../common/brand-studio/BrandStudio";

/** Drawer summary of a school's appearance; opens the full Brand studio. */
export function SchoolThemeEditor({
  school,
  onSaved,
}: {
  school: { id: string; name: string; themePrimary?: string | null; themeAccent?: string | null };
  onSaved: (config: SchoolThemeConfig, logoUrl: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const primary = school.themePrimary ?? BASE_COLOURS.light.primary;
  const accent = school.themeAccent ?? BASE_COLOURS.light.accent;
  const custom = Boolean(school.themePrimary || school.themeAccent);

  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-16 shrink-0 overflow-hidden rounded-lg ring-1 ring-line" aria-hidden>
          <span className="w-2/3" style={{ background: primary }} />
          <span className="flex-1" style={{ background: accent }} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-fg">{custom ? "Custom look" : "Platform look"}</p>
          <p className="text-xs text-fg-subtle">Colours (light &amp; dark), sidebar, cards, corners, background and logo.</p>
        </div>
      </div>
      <button type="button" onClick={() => setOpen(true)} className={`${btnClass("secondary")} mt-3 w-full`}>
        <Paintbrush size={16} />
        Open brand studio
      </button>
      {open ? (
        <BrandStudio
          school={{ id: school.id, name: school.name }}
          endpoint={`/api/superadmin/schools/${encodeURIComponent(school.id)}/theme`}
          canManageAccess
          onClose={() => setOpen(false)}
          onSaved={(config, logoUrl) => onSaved(config, logoUrl)}
        />
      ) : null}
    </div>
  );
}
