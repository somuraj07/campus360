/**
 * @jest-environment node
 */
import { GET, PUT } from "@/app/api/school/theme/route";
import { DEFAULT_THEME_CONFIG } from "@/lib/school/schoolTheme";

const mockGetServerSession = jest.fn();
const mockFindUnique = jest.fn();
const mockUpdate = jest.fn();
const mockSchoolIdViaStudentId = jest.fn();

jest.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));
jest.mock("@/lib/auth/authOptions", () => ({}));
jest.mock("@/lib/db", () => ({ __esModule: true, default: { user: { findUnique: jest.fn() } } }));
jest.mock("@sentry/nextjs", () => ({ setTag: jest.fn() }), { virtual: true });

jest.mock("@/lib/auth/tenant", () => {
  const actual = jest.requireActual("@/lib/auth/tenant");
  return {
    ...actual,
    schoolIdViaStudentId: (...args: unknown[]) => mockSchoolIdViaStudentId(...args),
  };
});

const mockWithTenantScopedClient = jest.fn(async (_schoolId: string, fn: (tx: unknown) => unknown) =>
  fn({
    school: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
    },
  })
);
jest.mock("@/lib/db/tenantClient", () => ({
  withTenantScopedClient: (...args: Parameters<typeof mockWithTenantScopedClient>) => mockWithTenantScopedClient(...args),
}));

const DEFAULT_RESPONSE = { theme: DEFAULT_THEME_CONFIG, brand: { name: null, logoUrl: null } };

describe("GET /api/school/theme", () => {
  beforeEach(() => {
    mockGetServerSession.mockReset();
    mockFindUnique.mockReset();
    mockSchoolIdViaStudentId.mockReset();
    mockWithTenantScopedClient.mockClear();
  });

  it("returns 401 without a session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("gives a Super Admin the platform look without querying any school", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "sa", role: "SUPERADMIN", schoolId: null } });
    const res = await GET();
    expect(await res.json()).toEqual(DEFAULT_RESPONSE);
    expect(mockWithTenantScopedClient).not.toHaveBeenCalled();
  });

  it("reads the staff member's own school through the tenant-scoped client", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "t1", role: "TEACHER", schoolId: "s1" } });
    mockFindUnique.mockResolvedValue({
      name: "Green Valley",
      logoUrl: "/uploads/logo.png",
      themeConfig: { light: { primary: "#7c3aed" }, cardStyle: "glass", showSchoolBrand: true },
      themePrimary: "#7c3aed",
      themeAccent: null,
    });
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.brand).toEqual({ name: "Green Valley", logoUrl: "/uploads/logo.png" });
    expect(json.theme.light.primary).toBe("#7c3aed");
    expect(json.theme.cardStyle).toBe("glass");
    expect(json.theme.showSchoolBrand).toBe(true);
    expect(mockWithTenantScopedClient).toHaveBeenCalledWith("s1", expect.any(Function));
    expect(mockFindUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "s1" } }));
  });

  it("resolves a parent's school from their student record when the token has none", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "p1", role: "STUDENT", schoolId: null, studentId: "st1" } });
    mockSchoolIdViaStudentId.mockResolvedValue("s2");
    mockFindUnique.mockResolvedValue({ name: "S2", logoUrl: null, themeConfig: null, themePrimary: null, themeAccent: "#f97316" });
    const json = await (await GET()).json();
    expect(json.theme.light.accent).toBe("#f97316");
    expect(mockWithTenantScopedClient).toHaveBeenCalledWith("s2", expect.any(Function));
  });

  it("sanitises whatever is stored", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "a1", role: "SCHOOLADMIN", schoolId: "s1" } });
    mockFindUnique.mockResolvedValue({
      name: "S1",
      logoUrl: null,
      themeConfig: { light: { primary: "red;background:url(x)", accent: "#ABC" }, radius: "<script>" },
      themePrimary: null,
      themeAccent: null,
    });
    const json = await (await GET()).json();
    expect(json.theme.light.primary).toBeNull();
    expect(json.theme.light.accent).toBe("#aabbcc");
    expect(json.theme.radius).toBe("default");
  });

  it("falls back to the platform look when the database read fails", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "a1", role: "SCHOOLADMIN", schoolId: "s1" } });
    mockFindUnique.mockRejectedValue(new Error("db down"));
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(DEFAULT_RESPONSE);
  });
});

describe("PUT /api/school/theme", () => {
  const put = (body: unknown) => PUT(new Request("http://localhost/api/school/theme", { method: "PUT", body: JSON.stringify(body) }));
  const stored = (themeConfig: unknown = null) => ({
    id: "s1",
    name: "S1",
    logoUrl: null,
    themeConfig,
    themePrimary: null,
    themeAccent: null,
  });

  beforeEach(() => {
    mockGetServerSession.mockReset().mockResolvedValue({ user: { id: "a1", role: "SCHOOLADMIN", schoolId: "s1" } });
    mockFindUnique.mockReset().mockResolvedValue(stored());
    mockUpdate.mockReset().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      ...stored(data.themeConfig),
      themePrimary: data.themePrimary ?? null,
      themeAccent: data.themeAccent ?? null,
    }));
    mockWithTenantScopedClient.mockClear();
  });

  it("lets a School Admin save their own school's look through the tenant-scoped client", async () => {
    const res = await put({ theme: { light: { primary: "#14532d" }, cardStyle: "glass" } });
    expect(res.status).toBe(200);
    expect(mockWithTenantScopedClient).toHaveBeenCalledWith("s1", expect.any(Function));
    const { where, data } = mockUpdate.mock.calls[0][0];
    expect(where).toEqual({ id: "s1" });
    expect(data.themeConfig.light.primary).toBe("#14532d");
    expect(data.themeConfig.cardStyle).toBe("glass");
  });

  it("refuses teachers, chairmen and parents", async () => {
    for (const role of ["TEACHER", "CHAIRMAN", "STUDENT", "SUPERADMIN"]) {
      mockGetServerSession.mockResolvedValue({ user: { id: "x", role, schoolId: "s1" } });
      expect((await put({ theme: {} })).status).toBe(403);
    }
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("refuses when a Super Admin has locked the school's appearance", async () => {
    mockFindUnique.mockResolvedValue(stored({ schoolCanEdit: false }));
    const res = await put({ theme: { light: { primary: "#14532d" } } });
    expect(res.status).toBe(403);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("never lets a School Admin change the lock", async () => {
    await put({ theme: { light: { primary: "#14532d" }, schoolCanEdit: false } });
    expect(mockUpdate.mock.calls[0][0].data.themeConfig.schoolCanEdit).toBe(true);
  });

  it("rejects logos from other websites", async () => {
    expect((await put({ logoUrl: "https://evil.example.com/x.png" })).status).toBe(400);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("returns 401 without a session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    expect((await put({ theme: {} })).status).toBe(401);
  });
});
