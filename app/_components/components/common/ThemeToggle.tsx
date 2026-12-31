"use client";

import { Moon, Sun, Monitor } from "lucide-react";
import { useTheme, type ThemePreference } from "../../context/ThemeContext";
import { useParentT, type MsgKey } from "@/app/_components/i18n/parent/ParentI18n";

/** Compact sun/moon icon button for the app header. */
export function ThemeToggleButton({ className = "" }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-lg text-fg-muted transition hover:bg-elev-2 hover:text-fg ${className}`}
    >
      {isDark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}

const OPTIONS: { value: ThemePreference; label: MsgKey; Icon: typeof Sun }[] = [
  { value: "light", label: "set.theme.light", Icon: Sun },
  { value: "dark", label: "set.theme.dark", Icon: Moon },
  { value: "system", label: "set.theme.system", Icon: Monitor },
];

/** Segmented Light / Dark / System control for settings pages. */
export function ThemeSegmentedControl() {
  const { preference, setPreference } = useTheme();
  const { t } = useParentT();
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-xl border border-line bg-elev-2 p-1">
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setPreference(value)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
              active ? "bg-surface text-fg shadow-card" : "text-fg-subtle hover:text-fg"
            }`}
          >
            <Icon size={15} />
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}
