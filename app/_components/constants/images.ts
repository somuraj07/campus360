/**
 * Avatars are inline SVGs, not links to an outside service: they always load (an `onError` handler that falls
 * back to a link can loop forever when that link fails too) and no student or staff name leaves the app.
 */
function svgDataUri(content: string): string {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#64748b"/>${content}</svg>`
  )}`;
}

/** Generic person picture, for when there is no photo. */
export const AVATAR_URL = svgDataUri(
  '<g fill="#fff"><circle cx="48" cy="37" r="16"/><path d="M16 88c2-20 15-30 32-30s30 10 32 30z"/></g>'
);

/** A picture with the person's initials; the generic picture when the name has no letters. */
export function initialsAvatar(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  if (!initials) return AVATAR_URL;
  return svgDataUri(
    `<text x="48" y="49" fill="#fff" font-family="system-ui,sans-serif" font-size="38" font-weight="600" text-anchor="middle" dominant-baseline="central">${initials}</text>`
  );
}
