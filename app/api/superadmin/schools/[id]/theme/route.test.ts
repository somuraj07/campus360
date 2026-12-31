/**
 * @jest-environment node
 */
import { Prisma } from "@prisma/client";
import { GET, PUT } from "@/app/api/superadmin/schools/[id]/theme/route";

const mockGetServerSession = jest.fn();
const mockFindUnique = jest.fn();
const mockUpdate = jest.fn();

jest.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));
jest.mock("@/lib/auth/authOptions", () => ({}));
jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: {
    school: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
    },
  },
}));

const params = Promise.resolve({ id: "s1" });
const put = (body: unknown) =>
  PUT(new Request("http://localhost/api/superadmin/schools/s1/theme", { method: "PUT", body: JSON.stringify(body) }), { params });

const row = (data: Record<string, unknown> = {}) => ({
  id: "s1",
  name: "School One",
  logoUrl: null,
  themeConfig: null,
  themePrimary: null,
  themeAccent: null,
  ...data,
});

describe("/api/superadmin/schools/[id]/theme", () => {
  const OLD_ENV = process.env.NEXT_PUBLIC_SUPABASE_URL;
  beforeAll(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc.supabase.co";
  });
  afterAll(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = OLD_ENV;
  });

  beforeEach(() => {
    mockGetServerSession.mockReset().mockResolvedValue({ user: { role: "SUPERADMIN" } });
    mockFindUnique.mockReset().mockResolvedValue(row());
    mockUpdate.mockReset().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => row(data));
  });

  it("rejects non-superadmins", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "SCHOOLADMIN" } });
    expect((await put({ theme: {} })).status).toBe(403);
    expect((await GET(new Request("http://x"), { params })).status).toBe(403);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("returns 401 without a session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    expect((await put({ theme: {} })).status).toBe(401);
  });

  it("stores a sanitised config and mirrors the light brand colours", async () => {
    const res = await put({
      theme: { light: { primary: "#7C3AED", accent: "f90", text: "nope" }, dark: { surface: "#111111" }, cardStyle: "glass", radius: "bogus" },
    });
    expect(res.status).toBe(200);
    const { data } = mockUpdate.mock.calls[0][0];
    expect(data.themePrimary).toBe("#7c3aed");
    expect(data.themeAccent).toBe("#ff9900");
    expect(data.themeConfig.light.text).toBeNull();
    expect(data.themeConfig.dark.surface).toBe("#111111");
    expect(data.themeConfig.cardStyle).toBe("glass");
    expect(data.themeConfig.radius).toBe("default");
    const json = await res.json();
    expect(json.theme.cardStyle).toBe("glass");
  });

  it("clears everything for an all-default config", async () => {
    await put({ theme: {} });
    const { data } = mockUpdate.mock.calls[0][0];
    expect(data.themePrimary).toBeNull();
    expect(data.themeAccent).toBeNull();
    expect(data.themeConfig).toBe(Prisma.DbNull);
  });

  it("accepts logos from our own storage and same-origin paths, and clears with null", async () => {
    await put({ logoUrl: "https://abc.supabase.co/storage/v1/object/public/uploads/global/branding/logo.png" });
    expect(mockUpdate.mock.calls[0][0].data.logoUrl).toContain("abc.supabase.co");
    await put({ logoUrl: "/uploads/branding/logo.png" });
    expect(mockUpdate.mock.calls[1][0].data.logoUrl).toBe("/uploads/branding/logo.png");
    await put({ logoUrl: null });
    expect(mockUpdate.mock.calls[2][0].data.logoUrl).toBeNull();
  });

  it("rejects logos hosted on other websites", async () => {
    for (const logoUrl of ["https://evil.example.com/logo.png", "javascript:alert(1)", "//evil.example.com/x.png", "http://abc.supabase.co/storage/v1/object/public/x.png"]) {
      expect((await put({ logoUrl })).status).toBe(400);
    }
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("leaves fields that are not sent unchanged", async () => {
    await put({ logoUrl: "/uploads/x.png" });
    const { data } = mockUpdate.mock.calls[0][0];
    expect(data).not.toHaveProperty("themeConfig");
    expect(data).not.toHaveProperty("themePrimary");
  });

  it("returns 404 for an unknown school", async () => {
    mockFindUnique.mockResolvedValue(null);
    expect((await put({ theme: {} })).status).toBe(404);
  });
});
