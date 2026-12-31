/**
 * @jest-environment node
 */
import { GET } from "@/app/api/notifications/latest/route";

const mockGetServerSession = jest.fn();
const mockFindMany = jest.fn();
const mockCount = jest.fn();

jest.mock("next-auth", () => ({ getServerSession: (...a: unknown[]) => mockGetServerSession(...a) }));
jest.mock("@/lib/auth/authOptions", () => ({}));
jest.mock("@/lib/db/tenantContext", () => ({
  tenantDb: {
    notification: {
      findMany: (...a: unknown[]) => mockFindMany(...a),
      count: (...a: unknown[]) => mockCount(...a),
    },
  },
}));

const get = (qs = "") => GET(new Request(`http://localhost/api/notifications/latest${qs}`));

describe("GET /api/notifications/latest", () => {
  beforeEach(() => {
    mockGetServerSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
    mockFindMany.mockReset().mockResolvedValue([{ id: "n1" }]);
    mockCount.mockReset().mockResolvedValue(3);
  });

  it("requires a session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    expect((await get()).status).toBe(401);
  });

  it("without since: only the unread count and a starting server time", async () => {
    const json = await (await get()).json();
    expect(json.notifications).toEqual([]);
    expect(json.unreadCount).toBe(3);
    expect(typeof json.serverTime).toBe("string");
    expect(mockFindMany).not.toHaveBeenCalled();
  });

  it("with since: only the caller's newer notifications", async () => {
    const json = await (await get("?since=2026-11-10T08:00:00.000Z")).json();
    expect(json.notifications).toEqual([{ id: "n1" }]);
    const where = mockFindMany.mock.calls[0][0].where;
    expect(where.userId).toBe("u1");
    expect(where.createdAt.gt.toISOString()).toBe("2026-11-10T08:00:00.000Z");
    expect(mockCount).toHaveBeenCalledWith({ where: { userId: "u1", isRead: false } });
  });

  it("ignores an invalid since", async () => {
    await get("?since=not-a-date");
    expect(mockFindMany).not.toHaveBeenCalled();
  });
});
