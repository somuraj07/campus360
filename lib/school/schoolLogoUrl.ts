/**
 * A school logo is shown to every user of that school, so only accept images we host ourselves:
 * our Supabase storage bucket (production) or a same-origin path (local dev uploads).
 */
export function isAllowedSchoolLogoUrl(value: string, supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? ""): boolean {
  const v = value.trim();
  if (!v || v.length > 1000) return false;
  if (v.startsWith("/") && !v.startsWith("//") && !v.includes("..")) return true;
  if (!supabaseUrl) return false;
  try {
    const url = new URL(v);
    const base = new URL(supabaseUrl);
    return url.protocol === "https:" && url.host === base.host && url.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}
