import type { Palette } from "@/lib/school/schoolTheme";

/** Starting points for a school's light palette; every colour can still be changed afterwards. */
export const BRAND_PRESETS: { name: string; light: Partial<Palette> }[] = [
  { name: "Classic navy", light: {} },
  { name: "Forest", light: { primary: "#14532d", accent: "#eab308", background: "#f4f8f5", text: "#13261a" } },
  { name: "Maroon", light: { primary: "#7f1d1d", accent: "#f59e0b", background: "#fbf6f4", text: "#2b1414" } },
  { name: "Royal", light: { primary: "#3730a3", accent: "#f472b6", background: "#f6f6fd", text: "#1e1b4b" } },
  { name: "Teal", light: { primary: "#115e59", accent: "#fb923c", background: "#f3f9f8", text: "#12302d" } },
  { name: "Plum", light: { primary: "#581c87", accent: "#facc15", background: "#f9f5fc", text: "#2a1240" } },
  { name: "Ocean", light: { primary: "#075985", accent: "#34d399", background: "#f2f8fb", text: "#0c2a3a" } },
  { name: "Charcoal", light: { primary: "#1f2937", accent: "#ef4444", background: "#f5f5f4", text: "#1c1917" } },
  { name: "Minimal", light: { primary: "#2563eb", accent: "#f59e0b", sidebar: "#ffffff", background: "#f8fafc", text: "#0f172a" } },
  { name: "Sunrise", light: { primary: "#c2410c", accent: "#0ea5e9", background: "#fff7ed", text: "#3b1d0b" } },
];
