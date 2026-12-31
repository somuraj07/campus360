/**
 * @jest-environment node
 */
import { DELETE, GET, POST } from "@/app/api/notifications/push/route";

const mockGetServerSession = jest.fn();
const mockUpsert = jest.fn();
const mockDeleteMany = jest.fn();

jest.mock("next-auth", () => ({ getServerSession: (...a: unknown[]) => mockGetServerSession(...a) }));
jest.mock("@/lib/auth/authOptions", () => ({}));
jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: {
    pushSubscription: {
      upsert: (...a: unknown[]) => mockUpsert(...a),
      deleteMany: (...a: unknown[]) => mockDeleteMany(...a),
    },
  },
}));
jest.mock("@/lib/push/webPush", () => ({ webPushPublicKey: () => "PUBKEY" }));

const req = (method: string, body?: unknown) =>
  new Request("http://localhost/api/notifications/push", { method, body: body === undefined ? undefined : JSON.stringify(body) });

const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "p", auth: "a" } };

describe("/api/notifications/push", () => {
  beforeEach(() => {
    mockGetServerSession.mockReset().mockResolvedValue({ user: { id: "u1", role: "TEACHER" } });
    mockUpsert.mockReset().mockResolvedValue({});
    mockDeleteMany.mockReset().mockResolvedValue({ count: 1 });
  });

  it("requires a session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    expect((await POST(req("POST", sub))).status).toBe(401);
  });

  it("returns the public key", async () => {
    expect(await (await GET()).json()).toEqual({ publicKey: "PUBKEY" });
  });

  it("saves the subscription for the signed-in user only", async () => {
    const res = await POST(req("POST", sub));
    expect(res.status).toBe(201);
    const arg = mockUpsert.mock.calls[0][0];
    expect(arg.where).toEqual({ endpoint: sub.endpoint });
    expect(arg.create.userId).toBe("u1");
    expect(arg.update.userId).toBe("u1");
  });

  it("rejects non-https endpoints and junk", async () => {
    expect((await POST(req("POST", { ...sub, endpoint: "http://evil.example.com/x" }))).status).toBe(400);
    expect((await POST(req("POST", { endpoint: "https://x" }))).status).toBe(400);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("refuses Super Admin subscriptions", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "sa", role: "SUPERADMIN" } });
    expect((await POST(req("POST", sub))).status).toBe(403);
  });

  it("only deletes the caller's own device", async () => {
    await DELETE(req("DELETE", { endpoint: sub.endpoint }));
    expect(mockDeleteMany).toHaveBeenCalledWith({ where: { endpoint: sub.endpoint, userId: "u1" } });
  });
});
