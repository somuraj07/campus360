import { AVATAR_URL, initialsAvatar } from "@/app/_components/constants/images";

const svg = (uri: string) => decodeURIComponent(uri.replace("data:image/svg+xml,", ""));

it("never points at an outside service", () => {
  for (const uri of [AVATAR_URL, initialsAvatar("Asha Rao")]) expect(uri).toMatch(/^data:image\/svg\+xml,/);
});

it.each([["Asha Rao", "AR"], ["  ravi  ", "R"], ["Anil Kumar Reddy", "AK"], ["సీత రామ", "సర"]])("draws the initials of %p", (name, initials) => {
  expect(svg(initialsAvatar(name))).toContain(`>${initials}</text>`);
});

it("ignores markup in a name and falls back when there are no letters", () => {
  expect(svg(initialsAvatar('<script> "x"'))).toContain(">SX</text>");
  expect(initialsAvatar(" -- ")).toBe(AVATAR_URL);
});
