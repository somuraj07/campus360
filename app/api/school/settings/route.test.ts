/**
 * @jest-environment node
 */
import { GET, PUT } from "@/app/api/school/settings/route";

jest.mock("@/lib/db/tenantContext", () => ({
  runInTenantScope: (schoolId: string, fn: (id: string) => unknown) => fn(schoolId),
  runInOptionalTenantScope: (_schoolId: unknown, fn: () => unknown) => fn(),
  tenantDb: new Proxy({}, { get: (_t, p) => (jest.requireMock("@/lib/db").default as Record<string | symbol, unknown>)[p] }),
}));

const mockGetServerSession = jest.fn();
const mockSchoolFindFirst = jest.fn();
const mockSettingsFindUnique = jest.fn();
const mockSettingsCreate = jest.fn();
const mockSettingsUpsert = jest.fn();

jest.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

jest.mock("@/lib/auth/authOptions", () => ({}));

jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: {
    school: { findFirst: (...args: unknown[]) => mockSchoolFindFirst(...args) },
    schoolSettings: {
      upsert: (...args: unknown[]) => mockSettingsUpsert(...args),
    },
  },
}));

// GET's read-or-create goes through the app_tenant-connected,
// RLS-restricted client (docs/SECURITY_REVIEW.md); PUT still uses the
// plain prisma import.
const mockWithTenantScopedClient = jest.fn(
  async (_schoolId: string, fn: (tx: unknown) => unknown) =>
    fn({
      schoolSettings: {
        findUnique: (...args: unknown[]) => mockSettingsFindUnique(...args),
        create: (...args: unknown[]) => mockSettingsCreate(...args),
      },
    })
);

jest.mock("@/lib/db/tenantClient", () => ({
  withTenantScopedClient: (...args: Parameters<typeof mockWithTenantScopedClient>) =>
    mockWithTenantScopedClient(...args),
}));

function makePutRequest(body: unknown) {
  return new Request("http://localhost/api/school/settings", { method: "PUT", body: JSON.stringify(body) });
}

// Saving an app password encrypts it; set the key here so the test doesn't depend on a local .env file.
const ORIGINAL_SECRET = process.env.UPI_CREDENTIALS_SECRET;
beforeAll(() => {
  process.env.UPI_CREDENTIALS_SECRET = "test-secret";
});
afterAll(() => {
  if (ORIGINAL_SECRET === undefined) delete process.env.UPI_CREDENTIALS_SECRET;
  else process.env.UPI_CREDENTIALS_SECRET = ORIGINAL_SECRET;
});

describe("GET /api/school/settings", () => {
  beforeEach(() => {
    mockGetServerSession.mockReset();
    mockSchoolFindFirst.mockReset();
    mockSettingsFindUnique.mockReset();
    mockSettingsCreate.mockReset();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("returns 400 when no school can be resolved", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1" } });
    mockSchoolFindFirst.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(400);
  });

  it("creates default settings when none exist", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1" } });
    mockSettingsFindUnique.mockResolvedValue(null);
    mockSettingsCreate.mockResolvedValue({ schoolId: "s1", admissionPrefix: "ADM" });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(mockSettingsCreate).toHaveBeenCalled();
  });

  it("refuses students and parents, and hides the payment inbox from teachers", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "STUDENT" } });
    expect((await GET()).status).toBe(403);

    mockSettingsFindUnique.mockResolvedValue({ schoolId: "s1", emailDomain: "gv.edu", upiGmailUser: "accounts@school.com" });
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "TEACHER" } });
    const asTeacher = (await (await GET()).json()).settings;
    expect(asTeacher.emailDomain).toBe("gv.edu");
    expect(asTeacher).not.toHaveProperty("upiGmailUser");
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "SCHOOLADMIN" } });
    expect((await (await GET()).json()).settings.upiGmailUser).toBe("accounts@school.com");
  });

  it("returns existing settings", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1" } });
    mockSettingsFindUnique.mockResolvedValue({ schoolId: "s1", admissionPrefix: "GW" });
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.settings.admissionPrefix).toBe("GW");
  });

  it("returns 500 when the database throws", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1" } });
    mockSettingsFindUnique.mockRejectedValue(new Error("DB exploded"));
    const res = await GET();
    expect(res.status).toBe(500);
  });
});

describe("PUT /api/school/settings", () => {
  beforeEach(() => {
    mockGetServerSession.mockReset();
    mockSettingsUpsert.mockReset();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const res = await PUT(makePutRequest({}));
    expect(res.status).toBe(401);
  });

  it.each(["STUDENT", "TEACHER"])("refuses every setting for a %s", async (role) => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role } });
    expect((await PUT(makePutRequest({ admissionPrefix: "X", emailDomain: "evil.example" }))).status).toBe(403);
    expect(mockSettingsUpsert).not.toHaveBeenCalled();
  });

  it("upserts the settings and clears UPI fields when given empty strings", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "SCHOOLADMIN" } });
    mockSettingsUpsert.mockResolvedValue({ schoolId: "s1" });
    const res = await PUT(
      makePutRequest({ admissionPrefix: "GW", upiId: "", upiGmailUser: "", upiGmailAppPassword: "" })
    );
    expect(res.status).toBe(200);
    expect(mockSettingsUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ admissionPrefix: "GW", upiId: null, upiGmailUser: null, upiGmailAppPasswordEnc: null }),
      })
    );
  });

  it("stores the Gmail app password encrypted and never sends it back", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "SCHOOLADMIN" } });
    mockSettingsUpsert.mockImplementation(async (args: { update: Record<string, unknown> }) => ({
      schoolId: "s1",
      hyperpgApiKey: "old-gateway-key",
      ...args.update,
    }));
    const res = await PUT(
      makePutRequest({
        upiId: "school@okhdfcbank",
        upiPayeeName: " Green Valley School ",
        upiGmailUser: "Accounts@School.com",
        upiGmailAppPassword: "abcd efgh ijkl mnop",
      })
    );
    expect(res.status).toBe(200);
    const update = mockSettingsUpsert.mock.calls[0][0].update;
    expect(update).toMatchObject({ upiId: "school@okhdfcbank", upiPayeeName: "Green Valley School", upiGmailUser: "accounts@school.com" });
    expect(update.upiGmailAppPasswordEnc).toMatch(/^v1:/);
    expect(update.upiGmailAppPasswordEnc).not.toContain("abcd");

    const { settings } = await res.json();
    expect(settings.upiGmailAppPasswordSet).toBe(true);
    expect(settings).not.toHaveProperty("upiGmailAppPasswordEnc");
    expect(settings).not.toHaveProperty("hyperpgApiKey");
  });

  it("keeps the saved app password when none is sent", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "SCHOOLADMIN" } });
    mockSettingsUpsert.mockResolvedValue({ schoolId: "s1" });
    await PUT(makePutRequest({ upiId: "school@okhdfcbank" }));
    expect(mockSettingsUpsert.mock.calls[0][0].update).not.toHaveProperty("upiGmailAppPasswordEnc");
  });

  it("rejects an invalid UPI ID, Gmail address or app password", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "SCHOOLADMIN" } });
    expect((await PUT(makePutRequest({ upiId: "not a upi id" }))).status).toBe(400);
    expect((await PUT(makePutRequest({ upiGmailUser: "nope" }))).status).toBe(400);
    expect((await PUT(makePutRequest({ upiGmailAppPassword: "short" }))).status).toBe(400);
    expect(mockSettingsUpsert).not.toHaveBeenCalled();
  });

  it("only lets school leadership change where payments go", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "TEACHER" } });
    const res = await PUT(makePutRequest({ upiId: "teacher@okaxis" }));
    expect(res.status).toBe(403);
    expect(mockSettingsUpsert).not.toHaveBeenCalled();
  });

  it("lets a school admin set the residency year months", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "SCHOOLADMIN" } });
    mockSettingsUpsert.mockResolvedValue({ schoolId: "s1", residencyYearMonths: 10 });
    const res = await PUT(makePutRequest({ residencyYearMonths: 10 }));
    expect(res.status).toBe(200);
    expect(mockSettingsUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: expect.objectContaining({ residencyYearMonths: 10 }) })
    );
  });

  it("refuses the residency year months for a teacher, and for a value outside 1-12", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "TEACHER" } });
    expect((await PUT(makePutRequest({ residencyYearMonths: 10 }))).status).toBe(403);
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "SCHOOLADMIN" } });
    expect((await PUT(makePutRequest({ residencyYearMonths: 13 }))).status).toBe(400);
    expect((await PUT(makePutRequest({ residencyYearMonths: 0 }))).status).toBe(400);
    expect((await PUT(makePutRequest({ residencyYearMonths: 9.5 }))).status).toBe(400);
    expect(mockSettingsUpsert).not.toHaveBeenCalled();
  });

  it("returns 500 when the database throws", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", schoolId: "s1", role: "SCHOOLADMIN" } });
    mockSettingsUpsert.mockRejectedValue(new Error("DB exploded"));
    const res = await PUT(makePutRequest({ admissionPrefix: "GW" }));
    expect(res.status).toBe(500);
  });
});
