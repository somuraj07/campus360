"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ImagePlus, Loader2, Moon, Sun, Trash2, X } from "lucide-react";
import {
  COLOUR_ROLES,
  DEFAULT_THEME_CONFIG,
  isDefaultThemeConfig,
  normalizeThemeConfig,
  previewTokens,
  type ColourRole,
  type SchoolThemeConfig,
  type ThemeMode,
} from "@/lib/school/schoolTheme";
import { uploadImage } from "../../../utils/upload";
import { Alert, Segmented, btnClass } from "../ui";
import { BrandPreview } from "./BrandPreview";
import { ColourRow, StudioSection } from "./BrandStudioFields";
import { BrandStyleSections } from "./BrandStyleSections";
import { BRAND_PRESETS } from "./brandStudioPresets";

const ROLE_INFO: Record<ColourRole, { label: string; hint: string; token: `--${string}` }> = {
  primary: { label: "Primary", hint: "Buttons, links, active items", token: "--primary" },
  accent: { label: "Accent", hint: "Highlights, badges, active marker", token: "--accent" },
  sidebar: { label: "Sidebar", hint: "Navigation panel", token: "--sidebar" },
  background: { label: "Page background", hint: "Behind cards", token: "--canvas" },
  surface: { label: "Cards", hint: "Panels, tables, forms", token: "--surface" },
  text: { label: "Text", hint: "Kept readable automatically", token: "--fg" },
};

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

type Props = {
  school: { id: string; name: string };
  /** GET/PUT endpoint: /api/superadmin/schools/[id]/theme (Super Admin) or /api/school/theme (School Admin). */
  endpoint: string;
  /** Super Admin only: show the "school can edit its own look" switch. */
  canManageAccess?: boolean;
  onClose: () => void;
  onSaved: (config: SchoolThemeConfig, logoUrl: string | null) => void;
};

/** Full-screen editor for one school's appearance with live light + dark previews. */
export function BrandStudio({ school, endpoint, canManageAccess = false, onClose, onSaved }: Props) {
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState<{ config: SchoolThemeConfig; logoUrl: string | null }>({
    config: DEFAULT_THEME_CONFIG,
    logoUrl: null,
  });
  const [config, setConfig] = useState<SchoolThemeConfig>(DEFAULT_THEME_CONFIG);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [editMode, setEditMode] = useState<ThemeMode>("light");
  const [previewMode, setPreviewMode] = useState<"both" | ThemeMode>("both");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(endpoint, {
          credentials: "include",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => ({}))) as { theme?: unknown; brand?: { logoUrl?: string | null }; message?: string };
        if (!res.ok) throw new Error(data.message || "Couldn't load this school's appearance");
        if (cancelled) return;
        const c = normalizeThemeConfig(data.theme);
        const logo = typeof data.brand?.logoUrl === "string" ? data.brand.logoUrl : null;
        setSaved({ config: c, logoUrl: logo });
        setConfig(c);
        setLogoUrl(logo);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Couldn't load this school's appearance");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  const dirty = JSON.stringify(config) !== JSON.stringify(saved.config) || logoUrl !== saved.logoUrl;

  const requestClose = () => {
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };

  // Capture phase: the school drawer underneath also closes on Escape — handle it here first so an
  // Escape never throws away unsaved studio changes (it only closes the studio when nothing changed).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      if (!dirty) onClose();
      else setConfirmDiscard(true);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [dirty, onClose]);

  const effective = useMemo(() => previewTokens(config, editMode), [config, editMode]);
  const palette = config[editMode];
  const setColour = (role: ColourRole, v: string | null) => {
    setConfirmDiscard(false);
    setConfig((c) => ({ ...c, [editMode]: { ...c[editMode], [role]: v } }));
  };
  const set = <K extends keyof SchoolThemeConfig>(key: K, v: SchoolThemeConfig[K]) => {
    setConfirmDiscard(false);
    setConfig((c) => ({ ...c, [key]: v }));
  };

  const activePreset = BRAND_PRESETS.find((p) => COLOUR_ROLES.every((r) => (p.light[r] ?? null) === config.light[r]));

  const onPickLogo = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Choose an image file (PNG, JPG, SVG or WebP).");
    if (file.size > MAX_LOGO_BYTES) return setError("Logo must be 2 MB or smaller.");
    setUploading(true);
    try {
      const url = await uploadImage(file, "branding");
      setLogoUrl(url);
      setConfig((c) => ({ ...c, showSchoolBrand: true }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: config, logoUrl }),
      });
      const data = (await res.json().catch(() => ({}))) as { theme?: unknown; brand?: { logoUrl?: string | null }; message?: string };
      if (!res.ok) throw new Error(data.message || "Couldn't save");
      const c = normalizeThemeConfig(data.theme);
      const logo = typeof data.brand?.logoUrl === "string" ? data.brand.logoUrl : null;
      setSaved({ config: c, logoUrl: logo });
      setConfig(c);
      setLogoUrl(logo);
      setConfirmDiscard(false);
      onSaved(c, logo);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-canvas" role="dialog" aria-modal="true" aria-labelledby="brand-studio-title">
      {/* Top bar */}
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-5 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-fg">Brand studio</p>
          <h2 id="brand-studio-title" className="truncate text-lg font-semibold text-fg">
            {school.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {
            // Reset the look, but never the Super Admin's access decision.
            setConfig((c) => ({ ...DEFAULT_THEME_CONFIG, schoolCanEdit: c.schoolCanEdit }));
            setConfirmDiscard(false);
          }}
          disabled={loading || saving || isDefaultThemeConfig({ ...config, schoolCanEdit: true })}
          className={btnClass("ghost", "sm")}
        >
          Reset to platform look
        </button>
        <button type="button" onClick={requestClose} className={btnClass(confirmDiscard ? "dangerSoft" : "secondary", "sm")}>
          {confirmDiscard ? "Discard changes" : dirty ? "Cancel" : "Close"}
        </button>
        <button type="button" onClick={() => void save()} disabled={loading || saving || !dirty} className={btnClass("primary", "sm")}>
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={requestClose} aria-label="Close" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle hover:bg-elev-2 hover:text-fg">
          <X size={18} />
        </button>
      </header>

      {loading ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-sm text-fg-subtle">
          <Loader2 size={18} className="animate-spin text-primary" />
          Loading appearance…
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[400px_minmax(0,1fr)]">
          {/* Controls */}
          <div className="min-h-0 overflow-y-auto border-r border-line bg-surface">
            {error ? (
              <div className="px-5 pt-4">
                <Alert tone="error">{error}</Alert>
              </div>
            ) : null}

            <StudioSection title="Palettes" description="A starting point for the light colours — fine-tune everything below.">
              <div className="grid grid-cols-5 gap-2">
                {BRAND_PRESETS.map((p) => {
                  const on = activePreset?.name === p.name;
                  const primary = p.light.primary ?? "#1e3a5f";
                  const accent = p.light.accent ?? "#d4af37";
                  const bg = p.light.background ?? "#f6f8fb";
                  return (
                    <button
                      key={p.name}
                      type="button"
                      title={p.name}
                      aria-label={`Use ${p.name} palette`}
                      aria-pressed={on}
                      onClick={() => {
                        setConfirmDiscard(false);
                        setConfig((c) => ({
                          ...c,
                          light: { primary: null, accent: null, sidebar: null, background: null, surface: null, text: null, ...p.light },
                        }));
                      }}
                      className={`overflow-hidden rounded-lg ring-offset-2 ring-offset-surface transition ${on ? "ring-2 ring-fg" : "ring-1 ring-line hover:ring-line-strong"}`}
                    >
                      <span className="flex h-9">
                        <span className="w-1/3" style={{ background: p.light.sidebar ?? primary }} />
                        <span className="flex flex-1 flex-col" style={{ background: bg }}>
                          <span className="m-1 h-1.5 rounded-full" style={{ background: primary }} />
                          <span className="mx-1 h-1.5 w-1/2 rounded-full" style={{ background: accent }} />
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {activePreset ? <p className="mt-2 text-xs text-fg-subtle">{activePreset.name}</p> : null}
            </StudioSection>

            <StudioSection title="Colours" description="Set light and dark separately. Empty dark colours follow the light ones.">
              <Segmented<ThemeMode>
                value={editMode}
                onChange={setEditMode}
                options={[
                  { value: "light", label: <span className="inline-flex items-center gap-1.5"><Sun size={13} /> Light</span> },
                  { value: "dark", label: <span className="inline-flex items-center gap-1.5"><Moon size={13} /> Dark</span> },
                ]}
                className="mb-1 w-full [&>button]:flex-1"
              />
              <div className="divide-y divide-line-subtle">
                {COLOUR_ROLES.map((role) => (
                  <ColourRow
                    key={`${editMode}-${role}`}
                    label={ROLE_INFO[role].label}
                    hint={ROLE_INFO[role].hint}
                    value={palette[role]}
                    effective={effective[ROLE_INFO[role].token] ?? "#000000"}
                    emptyLabel={editMode === "dark" && (role === "primary" || role === "accent") ? "Auto from light" : "Default"}
                    onChange={(v) => setColour(role, v)}
                  />
                ))}
              </div>
            </StudioSection>

            <BrandStyleSections config={config} onChange={set} />

            {canManageAccess ? (
              <StudioSection title="School access" description="Let this school's admins change their own look from Settings.">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5">
                  <span className="text-sm text-fg">School admins can customise</span>
                  <input
                    type="checkbox"
                    checked={config.schoolCanEdit}
                    onChange={(e) => set("schoolCanEdit", e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                </label>
                {!config.schoolCanEdit ? (
                  <p className="mt-2 text-xs text-fg-subtle">Locked — only you can change this school&apos;s appearance.</p>
                ) : null}
              </StudioSection>
            ) : null}

            <StudioSection title="School branding" description="Show the school's own logo and name at the top of the sidebar.">
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-white">
                  {logoUrl ? (
                    <img src={logoUrl} alt="School logo" className="h-full w-full object-contain p-1" />
                  ) : (
                    <ImagePlus size={20} className="text-fg-faint" />
                  )}
                </span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={btnClass("secondary", "sm")}>
                    {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                    {uploading ? "Uploading…" : logoUrl ? "Replace logo" : "Upload logo"}
                  </button>
                  {logoUrl ? (
                    <button type="button" onClick={() => setLogoUrl(null)} className={btnClass("ghost", "sm")}>
                      <Trash2 size={14} />
                      Remove
                    </button>
                  ) : null}
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onPickLogo(e.target.files?.[0])} />
              </div>
              <p className="mt-2 text-[11px] text-fg-subtle">PNG, JPG, SVG or WebP, up to 2 MB. Also used on printed reports.</p>
              <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5">
                <span className="text-sm text-fg">Show school logo &amp; name in the sidebar</span>
                <input
                  type="checkbox"
                  checked={config.showSchoolBrand}
                  onChange={(e) => set("showSchoolBrand", e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </label>
            </StudioSection>
          </div>

          {/* Preview */}
          <div className="min-h-0 overflow-y-auto bg-well p-5">
            <div className="mx-auto max-w-3xl space-y-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-fg">Live preview</p>
                <Segmented<"both" | ThemeMode>
                  value={previewMode}
                  onChange={setPreviewMode}
                  options={[
                    { value: "both", label: "Both" },
                    { value: "light", label: "Light" },
                    { value: "dark", label: "Dark" },
                  ]}
                />
              </div>
              {previewMode !== "dark" ? (
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-fg-subtle"><Sun size={13} /> Light mode</p>
                  <BrandPreview config={config} mode="light" schoolName={school.name} logoUrl={logoUrl} />
                </div>
              ) : null}
              {previewMode !== "light" ? (
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-fg-subtle"><Moon size={13} /> Dark mode</p>
                  <BrandPreview config={config} mode="dark" schoolName={school.name} logoUrl={logoUrl} />
                </div>
              ) : null}
              <p className="text-xs text-fg-subtle">
                Applies to this school&apos;s School Admin, Teacher, Chairman and Parent portals. Text colours are adjusted automatically when a
                combination would be hard to read.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
