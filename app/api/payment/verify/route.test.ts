/**
 * @jest-environment node
 */
import { POST } from "@/app/api/payment/verify/route";

// Rate limiting has its own dedicated tests (lib/rateLimit.test.ts).
jest.mock("@/lib/rateLimit", () => ({
  rateLimit: jest.fn().mockResolvedValue({ allowed: true, remaining: 399, resetInSeconds: 600 }),
  rateLimitKey: (...parts: string[]) => parts.join(":"),
}));

jest.mock("@/lib/db/tenantContext", () => ({
  runInTenantScope: (schoolId: string, fn: (id: string) => unknown) => fn(schoolId),
  tenantDb: new Proxy({}, { get: (_t, p) => (jest.requireMock("@/lib/db").default as Record<string | symbol, unknown>)[p] }),
}));

const mockGetServerSession = jest.fn();
const mockPaymentFindFirst = jest.fn();
const mockPaymentFindUnique = jest.fn();
const mockStudentFeeFindUnique = jest.fn();
const mockSettle = jest.fn();
const mockGetSchoolUpi = jest.fn();
const mockPlatformUpiProblem = jest.fn();
const mockUpiTestMode = jest.fn();

const upi = {
  getPayment: jest.fn(),
  claimUtr: jest.fn(),
  simulatePayment: jest.fn(),
  toPublic: jest.fn(async (p: { id: string; status: string }) => ({ id: p.id, status: p.status, public: true })),
};
const platformUpi = { ...upi, getPayment: jest.fn() };

jest.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));
jest.mock("@/lib/auth/authOptions", () => ({}));

jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: {
    payment: {
      findFirst: (...args: unknown[]) => mockPaymentFindFirst(...args),
      findUnique: (...args: unknown[]) => mockPaymentFindUnique(...args),
    },
    studentFee: { findUnique: (...args: unknown[]) => mockStudentFeeFindUnique(...args) },
  },
}));

jest.mock("@/lib/payments/upi/client", () => ({
  getSchoolUpi: (...args: unknown[]) => mockGetSchoolUpi(...args),
  getPlatformUpi: () => platformUpi,
  platformUpiProblem: () => mockPlatformUpiProblem(),
  upiTestMode: () => mockUpiTestMode(),
}));

jest.mock("@/lib/payments/settleOnlinePayment", () => ({
  settleOnlinePayment: (...args: unknown[]) => mockSettle(...args),
  isPlatformPurpose: (p: string | null) => p === "PARENT_SUBSCRIPTION",
}));

const request = (body: unknown) =>
  new Request("http://localhost/api/payment/verify", { method: "POST", body: JSON.stringify(body) });

const studentSession = { user: { id: "u1", role: "STUDENT", studentId: "stu1" } };

const feePayment = {
  id: "pay1",
  status: "PENDING",
  purpose: "FEES",
  upiPaymentId: "upi1",
  eventRegistrationId: null,
  student: { schoolId: "s1" },
};

const pending = { id: "upi1", status: "pending" };
const paid = { id: "upi1", status: "paid", utr: "123456789012" };

describe("POST /api/payment/verify", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetServerSession.mockResolvedValue(studentSession);
    mockPaymentFindFirst.mockResolvedValue(feePayment);
    mockPaymentFindUnique.mockResolvedValue({ id: "pay1", status: "PENDING" });
    mockStudentFeeFindUnique.mockResolvedValue({ studentId: "stu1", remainingFee: 500 });
    mockGetSchoolUpi.mockResolvedValue({ ok: true, upi });
    mockPlatformUpiProblem.mockReturnValue(null);
    mockUpiTestMode.mockReturnValue(false);
    upi.getPayment.mockResolvedValue(pending);
    platformUpi.getPayment.mockResolvedValue(pending);
  });

  it("returns 401 when no session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    expect((await POST(request({ order_id: "o1" }))).status).toBe(401);
  });

  it("returns 403 for non-student sessions", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", role: "SCHOOLADMIN" } });
    expect((await POST(request({ order_id: "o1" }))).status).toBe(403);
  });

  it("returns 400 without an order id", async () => {
    expect((await POST(request({}))).status).toBe(400);
  });

  it("only looks up the caller's own UPI payment", async () => {
    mockPaymentFindFirst.mockResolvedValue(null);
    const res = await POST(request({ order_id: "someone-elses" }));
    expect(res.status).toBe(404);
    expect(mockPaymentFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { studentId: "stu1", transactionId: "someone-elses", gateway: "UPI_ONLINE" } })
    );
    expect(mockSettle).not.toHaveBeenCalled();
  });

  it("returns 503 when the school's UPI account is no longer set up", async () => {
    mockGetSchoolUpi.mockResolvedValue({ ok: false, reason: "The school hasn't set up online payments yet." });
    expect((await POST(request({ order_id: "o1" }))).status).toBe(503);
  });

  it("returns the pending state without settling while the money hasn't arrived", async () => {
    const res = await POST(request({ order_id: "o1" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("pending");
    expect(json.upi).toEqual({ id: "upi1", status: "pending", public: true });
    expect(mockGetSchoolUpi).toHaveBeenCalledWith("s1");
    expect(mockSettle).not.toHaveBeenCalled();
  });

  it("settles the payment once the bank alert has arrived and returns the fresh fee", async () => {
    upi.getPayment.mockResolvedValue(paid);
    mockPaymentFindUnique.mockResolvedValue({ id: "pay1", status: "SUCCESS" });
    const res = await POST(request({ order_id: "o1" }));
    expect(res.status).toBe(200);
    expect(mockSettle).toHaveBeenCalledWith(paid, expect.objectContaining({ role: "SYSTEM" }));
    const json = await res.json();
    expect(json.payment.status).toBe("SUCCESS");
    expect(json.fee).toEqual({ studentId: "stu1", remainingFee: 500 });
  });

  it("settles an underpaid payment too (settleOnlinePayment marks it FAILED)", async () => {
    upi.getPayment.mockResolvedValue({ ...paid, status: "underpaid" });
    await POST(request({ order_id: "o1" }));
    expect(mockSettle).toHaveBeenCalledTimes(1);
  });

  it("reports PAID for a workshop payment instead of returning the fee", async () => {
    mockPaymentFindFirst.mockResolvedValue({ ...feePayment, eventRegistrationId: "reg1" });
    mockPaymentFindUnique.mockResolvedValue({ id: "pay1", status: "SUCCESS" });
    upi.getPayment.mockResolvedValue(paid);
    const json = await (await POST(request({ order_id: "o1" }))).json();
    expect(json.eventRegistration).toEqual({ paymentStatus: "PAID" });
    expect(json.fee).toBeUndefined();
    expect(mockStudentFeeFindUnique).not.toHaveBeenCalled();
  });

  it("checks a parent subscription against the platform account, not the school's", async () => {
    mockPaymentFindFirst.mockResolvedValue({ ...feePayment, purpose: "PARENT_SUBSCRIPTION" });
    await POST(request({ order_id: "o1" }));
    expect(platformUpi.getPayment).toHaveBeenCalledWith("upi1");
    expect(mockGetSchoolUpi).not.toHaveBeenCalled();
  });

  it("claims a UTR and passes the outcome back", async () => {
    upi.claimUtr.mockResolvedValue({ result: "not_found", triesLeft: 4, payment: pending });
    const res = await POST(request({ order_id: "o1", action: "utr", utr: "123456789012" }));
    expect(res.status).toBe(200);
    expect(upi.claimUtr).toHaveBeenCalledWith("upi1", "123456789012");
    expect((await res.json()).claim).toEqual({ result: "not_found", triesLeft: 4 });
  });

  it("explains a malformed UTR with a 400", async () => {
    upi.claimUtr.mockRejectedValue(Object.assign(new Error("bad"), { code: "BAD_UTR" }));
    const res = await POST(request({ order_id: "o1", action: "utr", utr: "12" }));
    expect(res.status).toBe(400);
    expect((await res.json()).message).toMatch(/12-digit/);
  });

  it("refuses to simulate a payment outside test mode", async () => {
    const res = await POST(request({ order_id: "o1", action: "simulate" }));
    expect(res.status).toBe(403);
    expect(upi.simulatePayment).not.toHaveBeenCalled();
  });

  it("simulates a payment in test mode", async () => {
    mockUpiTestMode.mockReturnValue(true);
    upi.simulatePayment.mockResolvedValue(paid);
    await POST(request({ order_id: "o1", action: "simulate" }));
    expect(upi.simulatePayment).toHaveBeenCalledWith("upi1");
    expect(mockSettle).toHaveBeenCalledWith(paid, expect.anything());
  });

  it("returns 410 when the payment is gone from the account it was made against", async () => {
    upi.getPayment.mockResolvedValue(null);
    expect((await POST(request({ order_id: "o1" }))).status).toBe(410);
  });
});
