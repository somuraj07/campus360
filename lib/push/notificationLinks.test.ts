import { notificationUrl } from "./notificationLinks";

describe("notificationUrl", () => {
  it("opens the matching tab in each portal", () => {
    expect(notificationUrl("SCHOOLADMIN", "LEAVE")).toBe("/schooladmin?tab=teacher-leaves");
    expect(notificationUrl("TEACHER", "HOMEWORK")).toBe("/teacher?tab=homework");
    expect(notificationUrl("STUDENT", "FEES")).toBe("/parent?tab=fees");
    expect(notificationUrl("STUDENT", "marks")).toBe("/parent?tab=marks");
  });

  it("falls back to the portal home for unknown types, and to / for unknown roles", () => {
    expect(notificationUrl("CHAIRMAN", "MARKS")).toBe("/chairman");
    expect(notificationUrl("SCHOOLADMIN", "SOMETHING")).toBe("/schooladmin");
    expect(notificationUrl(null, "FEES")).toBe("/");
  });
});
