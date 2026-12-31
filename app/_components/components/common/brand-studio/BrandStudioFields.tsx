"use client";

import { useEffect, useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { normalizeHex } from "@/lib/school/schoolTheme";

/**
 * One colour role: swatch picker + hex text. `value` null means "not customised" — the field then
 * shows `effective` (the platform default, or the colour derived from the light palette in dark mode).
 */
export function ColourRow({
  label,
  hint,
  value,
  effective,
  emptyLabel,
  onChange,
}: {
  label: string;
  hint: string;
  value: string | null;
  effective: string;
  emptyLabel: string;
  onChange: (v: string | null) => void;
}) {
  const shown = value ?? effective;
  const [text, setText] = useState(value ?? "");
  useEffect(() => setText(value ?? ""), [value]);
  const invalid = text.trim() !== "" && !normalizeHex(text);

  return (
    <div className="flex items-center gap-3 py-2">
      <input
        type="color"
        value={shown}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} colour`}
        className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-line-strong bg-surface p-1"
      />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-fg">{label}</p>
        <p className="truncate text-[11px] text-fg-subtle">{value ? hint : `${emptyLabel} · ${hint}`}</p>
      </div>
      <input
        type="text"
        value={text}
        placeholder={effective.toUpperCase()}
        onChange={(e) => {
          setText(e.target.value);
          const n = normalizeHex(e.target.value);
          if (n) onChange(n);
          if (e.target.value.trim() === "") onChange(null);
        }}
        onBlur={() => setText(value ?? "")}
        spellCheck={false}
        maxLength={7}
        aria-label={`${label} hex value`}
        aria-invalid={invalid}
        className={`h-9 w-[5.5rem] rounded-lg border bg-surface px-2 font-mono text-xs uppercase text-fg placeholder:text-fg-faint focus:outline-none focus:ring-4 ${
          invalid ? "border-red-400 focus:ring-red-500/15" : "border-line-strong focus:border-primary focus:ring-primary/10"
        }`}
      />
      <button
        type="button"
        onClick={() => onChange(null)}
        disabled={!value}
        title={`Back to ${emptyLabel.toLowerCase()}`}
        aria-label={`Reset ${label}`}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-elev-2 hover:text-fg disabled:invisible"
      >
        <RotateCcw size={14} />
      </button>
    </div>
  );
}

/** A row of selectable tiles with a small illustration each. */
export function OptionTiles<T extends string>({
  value,
  onChange,
  options,
  columns = 3,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; hint?: string; art: ReactNode }[];
  columns?: 2 | 3 | 4;
}) {
  const cols = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" }[columns];
  return (
    <div role="radiogroup" className={`grid ${cols} gap-2`}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            title={o.hint}
            className={`flex flex-col items-stretch gap-1.5 rounded-xl border p-2 text-left transition-colors ${
              on ? "border-primary bg-primary/[0.06] ring-1 ring-primary" : "border-line hover:border-line-strong hover:bg-elev-2"
            }`}
          >
            <span className="flex h-12 items-center justify-center overflow-hidden rounded-lg bg-elev-2">{o.art}</span>
            <span className={`text-xs font-medium ${on ? "text-primary" : "text-fg"}`}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function StudioSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="border-b border-line px-5 py-5 last:border-0">
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      {description ? <p className="mt-0.5 text-xs text-fg-subtle">{description}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}
