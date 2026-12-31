"use client";

import { Save } from "lucide-react";
import ParentSettingsView from "../settings/ParentSettingsView";
import SchoolAdminSettingsView from "../settings/SchoolAdminSettingsView";
import TeacherSettingsView from "../settings/TeacherSettingsView";
import type { CommonSettingsProps, PortalVariant } from "../settings/portalSettingsTypes";
import ParentTimellyLoader from "../parent/ParentTimellyLoader";
import PageHeader from "./PageHeader";
import { btnClass } from "./ui";
import TimellyLoader from "./TimellyLoader";
import { usePortalSettingsState, getSettingsSubtitle } from "./shared/portal-settings";
import { ThemeSegmentedControl } from "./ThemeToggle";
import { LANG_OPTIONS, useParentT } from "@/app/_components/i18n/parent/ParentI18n";

export default function PortalSettingsPanel({ portal }: { portal: PortalVariant }) {
  const {
    loading,
    saving,
    passwordSaving,
    uploading,
    form,
    setForm,
    passwords,
    setPasswords,
    prefs,
    setPrefs,
    toggleNotification,
    fileInputRef,
    handleUploadAvatar,
    handleCancel,
    handleSaveAll,
    canSave,
  } = usePortalSettingsState(portal);
  // English outside the parent portal (matches the old hard-coded text).
  const { t, lang, setLang } = useParentT();

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center px-4">
        {portal === "parent" ? (
          <ParentTimellyLoader preset="settings" className="w-full max-w-2xl" />
        ) : (
          <TimellyLoader
            title="Loading settings"
            steps={["Profile", "Preferences", "Security"]}
          />
        )}
      </div>
    );
  }

  const viewProps: CommonSettingsProps = {
    form,
    setForm,
    passwords,
    setPasswords,
    prefs,
    setPrefs,
    toggleNotification,
    fileInputRef,
    handleUploadAvatar,
    uploading,
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] pb-10">
      <PageHeader
        eyebrow={t("set.eyebrow")}
        title={t("nav.settings")}
        subtitle={portal === "parent" ? t("set.subtitle") : getSettingsSubtitle(portal)}
      />
      {portal === "parent" && (
        <section className="mb-5 rounded-2xl border border-line bg-elev-1 px-5 py-4">
          <h2 className="text-[15px] font-semibold text-fg">{t("lang.choose")}</h2>
          <p className="mt-0.5 text-xs text-fg-subtle">{t("set.langDesc")}</p>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:max-w-md">
            {LANG_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setLang(o.value)}
                aria-pressed={lang === o.value}
                className={`h-12 rounded-xl border text-[15px] font-semibold transition ${
                  lang === o.value ? "border-primary bg-primary/10 text-primary ring-2 ring-primary/30" : "border-line bg-surface text-fg hover:bg-elev-2"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </section>
      )}
      {/* School Admin settings has its own Appearance section (theme + school branding). */}
      {portal !== "schooladmin" && (
        <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-line bg-elev-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-fg">{t("set.appearance")}</h2>
            <p className="mt-0.5 text-xs text-fg-subtle">{t("set.appearanceDesc")}</p>
          </div>
          <ThemeSegmentedControl />
        </section>
      )}
      {portal === "teacher" && <TeacherSettingsView {...viewProps} />}
      {portal === "schooladmin" && <SchoolAdminSettingsView {...viewProps} />}
      {portal === "parent" && <ParentSettingsView {...viewProps} />}

      <div
        className={`sticky bottom-3 z-20 mt-8 flex items-center justify-end gap-3 rounded-2xl border px-4 py-3 transition-colors ${
          canSave ? "border-line bg-surface shadow-pop" : "border-transparent bg-transparent"
        }`}
      >
        {canSave ? <p className="mr-auto text-sm text-fg-muted">{t("set.unsaved")}</p> : null}
        {portal === "parent" && (
          <button
            type="button"
            onClick={handleCancel}
            className={btnClass("secondary")}
          >
            {t("chrome.cancel")}
          </button>
        )}
        <button
          type="button"
          onClick={handleSaveAll}
          disabled={!canSave || saving || passwordSaving}
          className={btnClass("primary")}
        >
          <Save size={16} />
          {saving || passwordSaving ? t("set.saving") : portal === "teacher" ? "Save All Settings" : t("set.save")}
        </button>
      </div>
    </div>
  );
}
