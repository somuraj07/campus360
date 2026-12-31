"use client";

import type { SchoolThemeConfig } from "@/lib/school/schoolTheme";
import { OptionTiles, StudioSection } from "./BrandStudioFields";

/** Sidebar / card / corner / background style pickers for the Brand studio. */
export function BrandStyleSections({
  config,
  onChange,
}: {
  config: SchoolThemeConfig;
  onChange: <K extends keyof SchoolThemeConfig>(key: K, value: SchoolThemeConfig[K]) => void;
}) {
  const glassWithoutBackdrop = (config.cardStyle === "glass" || config.sidebarStyle === "glass") && config.backdrop === "plain";
  return (
    <>
    <StudioSection title="Sidebar style">
      <OptionTiles
        columns={2}
        value={config.sidebarStyle}
        onChange={(v) => onChange("sidebarStyle", v)}
        options={[
          { value: "solid", label: "Solid", art: <span className="h-9 w-6 rounded" style={{ background: "var(--primary)" }} /> },
          {
            value: "glass",
            label: "Glass",
            hint: "Frosted, see-through sidebar",
            art: (
              <span className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_30%,var(--accent),transparent_65%)]">
                <span
                  className="h-9 w-6 rounded border border-white/40 backdrop-blur"
                  style={{ background: "color-mix(in srgb, var(--primary) 45%, transparent)" }}
                />
              </span>
            ),
          },
        ]}
      />
    </StudioSection>

    <StudioSection title="Cards" description="Panels, tables and summary cards across every page.">
      <OptionTiles
        columns={4}
        value={config.cardStyle}
        onChange={(v) => onChange("cardStyle", v)}
        options={[
          { value: "solid", label: "Solid", art: <span className="h-7 w-10 rounded-md border border-line bg-surface shadow-sm" /> },
          {
            value: "glass",
            label: "Glass",
            hint: "iPhone-style frosted glass",
            art: (
              <span className="relative flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_30%,var(--primary),transparent_60%),radial-gradient(circle_at_70%_70%,var(--accent),transparent_60%)]">
                <span className="h-7 w-10 rounded-md border border-white/50 bg-white/40 backdrop-blur-md" />
              </span>
            ),
          },
          { value: "outline", label: "Outline", art: <span className="h-7 w-10 rounded-md border-2 border-line-strong" /> },
          { value: "flat", label: "Flat", art: <span className="h-7 w-10 rounded-md bg-surface" /> },
        ]}
      />
    </StudioSection>

    <StudioSection title="Corners">
      <OptionTiles
        value={config.radius}
        onChange={(v) => onChange("radius", v)}
        options={[
          { value: "sharp", label: "Sharp", art: <span className="h-7 w-10 rounded-[3px] border-2 border-fg-subtle" /> },
          { value: "default", label: "Standard", art: <span className="h-7 w-10 rounded-lg border-2 border-fg-subtle" /> },
          { value: "round", label: "Round", art: <span className="h-7 w-10 rounded-2xl border-2 border-fg-subtle" /> },
        ]}
      />
    </StudioSection>

    <StudioSection title="Page background">
      <OptionTiles
        value={config.backdrop}
        onChange={(v) => onChange("backdrop", v)}
        options={[
          { value: "plain", label: "Plain", art: <span className="h-full w-full bg-canvas" /> },
          {
            value: "soft",
            label: "Soft glow",
            art: <span className="h-full w-full bg-[radial-gradient(circle_at_0%_0%,color-mix(in_srgb,var(--primary)_30%,transparent),transparent_70%)]" />,
          },
          {
            value: "mesh",
            label: "Mesh",
            art: (
              <span className="h-full w-full bg-[radial-gradient(at_15%_15%,color-mix(in_srgb,var(--primary)_45%,transparent),transparent_55%),radial-gradient(at_85%_85%,color-mix(in_srgb,var(--accent)_45%,transparent),transparent_55%)]" />
            ),
          },
        ]}
      />
      {glassWithoutBackdrop ? (
        <p className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-accent/10 px-3 py-2 text-xs text-fg-muted">
          Glass looks best over a coloured background.
          <button type="button" onClick={() => onChange("backdrop", "mesh")} className="font-semibold text-primary hover:underline">
            Use Mesh
          </button>
        </p>
      ) : null}
    </StudioSection>
    </>
  );
}
