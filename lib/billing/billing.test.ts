/** @jest-environment node */
import { ANNUAL_MONTHS_CHARGED, PLANS, annualSaving, periodEnd, planCoversStudents, planForStudentCount, planPrice } from "./plans";
import { accessEndsAtMs, accessState, daysLeft, isAccessOver, matchesPrefix, LOCKED_API_ALLOWLIST, LOCKED_PAGE_PREFIXES } from "./access";
import { generateTrialKey, hashTrialKey, normalizeTrialKey, trialKeyHint, trialKeyState } from "./trialKeys";

describe("plans", () => {
  it("prices the four tiers per month", () => {
    expect(PLANS.map((p) => [p.maxStudents, p.monthly])).toEqual([[200, 999], [500, 1999], [1000, 3500], [null, 5999]]);
  });

  it("charges ten months for a year", () => {
    expect(ANNUAL_MONTHS_CHARGED).toBe(10);
    expect(planPrice("STARTER", "ANNUAL")).toBe(9990);
    expect(planPrice("GROWTH", "ANNUAL")).toBe(19990);
    expect(planPrice("PRO", "ANNUAL")).toBe(35000);
    expect(planPrice("UNLIMITED", "ANNUAL")).toBe(59990);
    expect(annualSaving("PRO")).toBe(7000);
  });

  it("picks the smallest tier that covers the student count", () => {
    expect(planForStudentCount(0).key).toBe("STARTER");
    expect(planForStudentCount(200).key).toBe("STARTER");
    expect(planForStudentCount(201).key).toBe("GROWTH");
    expect(planForStudentCount(500).key).toBe("GROWTH");
    expect(planForStudentCount(1000).key).toBe("PRO");
    expect(planForStudentCount(1001).key).toBe("UNLIMITED");
    expect(planCoversStudents("STARTER", 201)).toBe(false);
    expect(planCoversStudents("UNLIMITED", 50000)).toBe(true);
  });

  it("adds a calendar month or year, clamping the day", () => {
    expect(periodEnd(new Date("2026-11-16T10:00:00Z"), "MONTHLY").toISOString()).toBe("2026-12-16T10:00:00.000Z");
    expect(periodEnd(new Date("2027-01-31T10:00:00Z"), "MONTHLY").toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(periodEnd(new Date("2026-12-31T10:00:00Z"), "MONTHLY").toISOString()).toBe("2027-01-31T10:00:00.000Z");
    expect(periodEnd(new Date("2026-11-16T10:00:00Z"), "ANNUAL").toISOString()).toBe("2027-11-16T10:00:00.000Z");
  });
});

describe("access", () => {
  const now = Date.parse("2026-11-16T00:00:00Z");
  const day = 86_400_000;

  it("never locks a school that isn't billed", () => {
    const school = { planStatus: "LEGACY", trialEndsAt: null, subscriptionEndsAt: null };
    expect(accessEndsAtMs(school)).toBeNull();
    expect(accessState(school, now)).toBe("LEGACY");
    expect(isAccessOver(null, now)).toBe(false);
    expect(isAccessOver(undefined, now)).toBe(false);
  });

  it("runs a trial until its end date, then locks", () => {
    const school = { planStatus: "TRIAL", trialEndsAt: new Date(now + 7 * day), subscriptionEndsAt: null };
    expect(accessState(school, now)).toBe("TRIAL");
    expect(accessState(school, now + 7 * day)).toBe("EXPIRED");
    expect(isAccessOver(accessEndsAtMs(school), now + 7 * day - 1)).toBe(false);
    expect(isAccessOver(accessEndsAtMs(school), now + 7 * day)).toBe(true);
    expect(daysLeft(now + 7 * day, now)).toBe(7);
    expect(daysLeft(now + 1, now)).toBe(1);
  });

  it("locks a trial or plan that has no end date", () => {
    expect(accessState({ planStatus: "TRIAL", trialEndsAt: null, subscriptionEndsAt: null }, now)).toBe("EXPIRED");
    expect(accessState({ planStatus: "ACTIVE", trialEndsAt: null, subscriptionEndsAt: null }, now)).toBe("EXPIRED");
  });

  it("keeps a paid school open until the later of plan and trial end", () => {
    const school = { planStatus: "ACTIVE", trialEndsAt: new Date(now + 3 * day), subscriptionEndsAt: new Date(now + 30 * day).toISOString() };
    expect(accessEndsAtMs(school)).toBe(now + 30 * day);
    expect(accessState(school, now)).toBe("ACTIVE");
    expect(accessState(school, now + 31 * day)).toBe("EXPIRED");
  });

  it("leaves sign-in and billing reachable for a locked school", () => {
    expect(matchesPrefix("/api/auth/session", LOCKED_API_ALLOWLIST)).toBe(true);
    expect(matchesPrefix("/api/billing/checkout", LOCKED_API_ALLOWLIST)).toBe(true);
    expect(matchesPrefix("/api/health", LOCKED_API_ALLOWLIST)).toBe(true);
    expect(matchesPrefix("/api/student/list", LOCKED_API_ALLOWLIST)).toBe(false);
    expect(matchesPrefix("/api/healthcheck-other", LOCKED_API_ALLOWLIST)).toBe(false);
    expect(matchesPrefix("/schooladmin", LOCKED_PAGE_PREFIXES)).toBe(true);
    expect(matchesPrefix("/parent/anything", LOCKED_PAGE_PREFIXES)).toBe(true);
    expect(matchesPrefix("/subscription", LOCKED_PAGE_PREFIXES)).toBe(false);
    expect(matchesPrefix("/superadmin", LOCKED_PAGE_PREFIXES)).toBe(false);
  });
});

describe("trial keys", () => {
  it("generates readable, unique keys", () => {
    const a = generateTrialKey();
    expect(a).toMatch(/^TRIAL-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    expect(generateTrialKey()).not.toBe(a);
  });

  it("matches a key however it is typed", () => {
    const key = "TRIAL-7KQ2-M9XH-4TBD";
    expect(normalizeTrialKey(" trial 7kq2 m9xh-4tbd ")).toBe("TRIAL7KQ2M9XH4TBD");
    expect(hashTrialKey("trial-7kq2-m9xh-4tbd")).toBe(hashTrialKey(key));
    expect(hashTrialKey("TRIAL-7KQ2-M9XH-4TBE")).not.toBe(hashTrialKey(key));
    expect(trialKeyHint(key)).toBe("4TBD");
  });

  it("reports whether a key can still be used", () => {
    const now = Date.now();
    const base = { usedAt: null, revokedAt: null, expiresAt: new Date(now + 1000) };
    expect(trialKeyState(base, now)).toBe("UNUSED");
    expect(trialKeyState({ ...base, usedAt: new Date() }, now)).toBe("USED");
    expect(trialKeyState({ ...base, revokedAt: new Date() }, now)).toBe("REVOKED");
    expect(trialKeyState({ ...base, expiresAt: new Date(now - 1) }, now)).toBe("EXPIRED");
  });
});
