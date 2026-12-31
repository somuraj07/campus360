import { needsTranslation, splitWhitespace } from "./autoTranslateRules";

describe("needsTranslation", () => {
  it("translates English content when Telugu or Hindi is chosen", () => {
    expect(needsTranslation("Parent-teacher meeting", "te")).toBe(true);
    expect(needsTranslation("Half yearly exams run from 16 November to 23 November.", "hi")).toBe(true);
    expect(needsTranslation("Aarav Sharma", "te")).toBe(true);
    expect(needsTranslation("PARENT", "hi")).toBe(true);
  });

  it("leaves text that is already in the chosen language", () => {
    expect(needsTranslation("సర్క్యులర్లు & నోటీసులు", "te")).toBe(false);
    expect(needsTranslation("PDF డౌన్‌లోడ్", "te")).toBe(false);
    expect(needsTranslation("होम", "hi")).toBe(false);
    expect(needsTranslation("Parent-teacher meeting", "en")).toBe(false);
  });

  it("translates between the other languages", () => {
    expect(needsTranslation("రేపు సెలవు", "hi")).toBe(true);
    expect(needsTranslation("कल छुट्टी है", "te")).toBe(true);
    expect(needsTranslation("రేపు సెలవు", "en")).toBe(true);
  });

  it("never touches emails, links, codes, file names, initials or numbers", () => {
    for (const lang of ["te", "hi", "en"] as const) {
      expect(needsTranslation("aarav.sharma@example.com", lang)).toBe(false);
      expect(needsTranslation("https://example.com/notice.pdf", lang)).toBe(false);
      expect(needsTranslation("CIR/2026/002", lang)).toBe(false);
      expect(needsTranslation("ADM-00123", lang)).toBe(false);
      expect(needsTranslation("timetable.pdf", lang)).toBe(false);
      expect(needsTranslation("RS", lang)).toBe(false);
      expect(needsTranslation("A+", lang)).toBe(false);
      expect(needsTranslation("9:30", lang)).toBe(false);
      expect(needsTranslation("₹ 12,500", lang)).toBe(false);
      expect(needsTranslation("  ", lang)).toBe(false);
    }
  });
});

describe("splitWhitespace", () => {
  it("keeps surrounding whitespace apart from the text", () => {
    expect(splitWhitespace("  Annual day \n")).toEqual({ lead: "  ", core: "Annual day", trail: " \n" });
    expect(splitWhitespace("Annual day")).toEqual({ lead: "", core: "Annual day", trail: "" });
  });
});
