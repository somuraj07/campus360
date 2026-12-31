/**
 * @jest-environment node
 */
import { reconcilePendingPayments } from "@/lib/payments/reconcilePendingPayments";

jest.mock("@/lib/db/tenantContext", () => ({
  runInTenantScope: (_id: string, fn: () => unknown) => fn(),
  tenantDb: new Proxy({}, { get: (_t, p) => (jest.requireMock("@/lib/db").default as Record<string | symbol, unknown>)[p] }),
}));

const mockCount = jest.fn();
const mockFindMany = jest.fn();
const mockUpdateMany = jest.fn();
const mockRegUpdate = jest.fn();
const mockAuditCreate = jest.fn();

jest.mock("@/lib/db", () => {
  const tx = {
    paymentAuditLog: { create: (...a: unknown[]) => mockAuditCreate(...a) },
    payment: { updateMany: (...a: unknown[]) => mockUpdateMany(...a) },
    eventRegistration: { updateMany: (...a: unknown[]) => mockRegUpdate(...a) },
  };
  return {
    __esModule: true,
    default: {
      payment: {
        count: (...a: unknown[]) => mockCount(...a),
        findMany: (...a: unknown[]) => mockFindMany(...a),
      },
      $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
    },
  };
});

const mockSettle = jest.fn();
jest.mock("@/lib/payments/settleOnlinePayment", () => ({
  settleOnlinePayment: (...a: unknown[]) => mockSettle(...a),
  isPlatformPurpose: (p: string | null) => p === "PARENT_SUBSCRIPTION",
}));

const schoolUpi = { sync: jest.fn(), getPayment: jest.fn() };
const platformUpi = { sync: jest.fn(), getPayment: jest.fn() };
const mockGetSchoolUpi = jest.fn();
const mockPlatformUpiProblem = jest.fn();
jest.mock("@/lib/payments/upi/client", () => ({
  getSchoolUpi: (...a: unknown[]) => mockGetSchoolUpi(...a),
  getPlatformUpi: () => platformUpi,
  platformUpiProblem: () => mockPlatformUpiProblem(),
}));

const NOW = new Date("2026-11-16T12:00:00.000Z");
const HOUR = 3_600_000;

const pendingPayment = {
  id: "p1",
  studentId: "s1",
  purpose: "FEES",
  upiPaymentId: "upi1",
  eventRegistrationId: null,
  student: { schoolId: "sch1" },
};

const upiPayment = (status: string, expiredHoursAgo = -0.1) => ({
  id: "upi1",
  status,
  expiresAt: new Date(NOW.getTime() - expiredHoursAgo * HOUR).toISOString(),
});

beforeEach(() => {
  jest.clearAllMocks();
  mockCount.mockResolvedValue(0);
  mockFindMany.mockResolvedValue([pendingPayment]);
  mockUpdateMany.mockResolvedValue({ count: 1 });
  mockAuditCreate.mockResolvedValue({});
  mockSettle.mockResolvedValue("SUCCESS");
  mockGetSchoolUpi.mockResolvedValue({ ok: true, upi: schoolUpi });
  mockPlatformUpiProblem.mockReturnValue(null);
  schoolUpi.sync.mockResolvedValue({ ran: true, error: null });
  platformUpi.sync.mockResolvedValue({ ran: true, error: null });
  schoolUpi.getPayment.mockResolvedValue(upiPayment("pending"));
  platformUpi.getPayment.mockResolvedValue(upiPayment("pending"));
});

describe("reconcilePendingPayments", () => {
  it("only picks up recent PENDING online UPI payments", async () => {
    await reconcilePendingPayments(NOW);
    const where = mockFindMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ status: "PENDING", gateway: "UPI_ONLINE", upiPaymentId: { not: null } });
    expect(where.createdAt.gte.getTime()).toBe(NOW.getTime() - 7 * 24 * HOUR);
  });

  it("checks the newest payments first, so abandoned QR codes can't hold up a new payment", async () => {
    await reconcilePendingPayments(NOW);
    const args = mockFindMany.mock.calls[0][0];
    expect(args.orderBy).toEqual({ createdAt: "desc" });
    expect(args.take).toBeGreaterThanOrEqual(1000);
  });

  it("stops before the cron route's time limit and leaves the rest for the next run", async () => {
    mockFindMany.mockResolvedValue([pendingPayment, { ...pendingPayment, id: "p2", upiPaymentId: "upi2" }]);
    const clock = jest.spyOn(Date, "now").mockReturnValueOnce(0).mockReturnValueOnce(0).mockReturnValue(50_000);
    const r = await reconcilePendingPayments(NOW);
    clock.mockRestore();
    expect(r.checked).toBe(1);
  });

  it("settles a payment whose credit has arrived", async () => {
    const paid = upiPayment("paid");
    schoolUpi.getPayment.mockResolvedValue(paid);
    const r = await reconcilePendingPayments(NOW);
    expect(mockGetSchoolUpi).toHaveBeenCalledWith("sch1");
    expect(schoolUpi.getPayment).toHaveBeenCalledWith("upi1", { sync: false });
    expect(mockSettle).toHaveBeenCalledWith(paid, expect.objectContaining({ name: "Payment reconcile job", role: "SYSTEM" }));
    expect(r.succeeded).toBe(1);
  });

  it("does not count a payment another path already settled", async () => {
    schoolUpi.getPayment.mockResolvedValue(upiPayment("paid"));
    mockSettle.mockResolvedValue("ALREADY");
    const r = await reconcilePendingPayments(NOW);
    expect(r.succeeded).toBe(0);
  });

  it("counts an underpaid payment as failed", async () => {
    schoolUpi.getPayment.mockResolvedValue(upiPayment("underpaid"));
    mockSettle.mockResolvedValue("UNDERPAID");
    const r = await reconcilePendingPayments(NOW);
    expect(r.failed).toBe(1);
  });

  it("reads each account's inbox once, however many payments it has", async () => {
    mockFindMany.mockResolvedValue([
      pendingPayment,
      { ...pendingPayment, id: "p2", upiPaymentId: "upi2" },
      { ...pendingPayment, id: "p3", upiPaymentId: "upi3", purpose: "PARENT_SUBSCRIPTION" },
    ]);
    const r = await reconcilePendingPayments(NOW);
    expect(mockGetSchoolUpi).toHaveBeenCalledTimes(1);
    expect(schoolUpi.sync).toHaveBeenCalledTimes(1);
    expect(platformUpi.sync).toHaveBeenCalledTimes(1);
    expect(platformUpi.getPayment).toHaveBeenCalledWith("upi3", { sync: false });
    expect(r.checked).toBe(3);
    expect(r.stillPending).toBe(3);
  });

  it("leaves a QR inside its claim window pending", async () => {
    schoolUpi.getPayment.mockResolvedValue(upiPayment("expired", 47));
    const r = await reconcilePendingPayments(NOW);
    expect(r.stillPending).toBe(1);
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it("closes a QR that expired more than 48 hours ago as FAILED, with an audit row", async () => {
    schoolUpi.getPayment.mockResolvedValue(upiPayment("expired", 49));
    const r = await reconcilePendingPayments(NOW);
    expect(r.failed).toBe(1);
    expect(mockUpdateMany).toHaveBeenCalledWith({ where: { id: "p1", status: "PENDING" }, data: { status: "FAILED" } });
    expect(mockAuditCreate.mock.calls[0][0].data).toMatchObject({
      schoolId: "sch1",
      paymentId: "p1",
      action: "STATUS",
      actorName: "Payment reconcile job",
    });
    expect(mockAuditCreate.mock.calls[0][0].data.summary).toMatch(/PENDING -> FAILED/);
  });

  it("marks the workshop registration FAILED with it, unless another checkout paid for it", async () => {
    mockFindMany.mockResolvedValue([{ ...pendingPayment, eventRegistrationId: "er1" }]);
    schoolUpi.getPayment.mockResolvedValue(upiPayment("expired", 49));
    await reconcilePendingPayments(NOW);
    expect(mockRegUpdate).toHaveBeenCalledWith({
      where: { id: "er1", paymentStatus: { not: "PAID" } },
      data: { paymentStatus: "FAILED" },
    });
  });

  it("writes nothing when another path flipped the row first", async () => {
    schoolUpi.getPayment.mockResolvedValue(upiPayment("expired", 49));
    mockUpdateMany.mockResolvedValue({ count: 0 });
    const r = await reconcilePendingPayments(NOW);
    expect(r.failed).toBe(0);
    expect(mockAuditCreate).not.toHaveBeenCalled();
  });

  it("counts an error when the school has no UPI account any more", async () => {
    mockGetSchoolUpi.mockResolvedValue({ ok: false, reason: "not set up" });
    const r = await reconcilePendingPayments(NOW);
    expect(r.errors).toBe(1);
    expect(mockSettle).not.toHaveBeenCalled();
  });

  it("counts an error when the UPI payment can't be found", async () => {
    schoolUpi.getPayment.mockResolvedValue(null);
    const r = await reconcilePendingPayments(NOW);
    expect(r.errors).toBe(1);
  });

  it("keeps going after one payment throws", async () => {
    mockFindMany.mockResolvedValue([pendingPayment, { ...pendingPayment, id: "p2", upiPaymentId: "upi2" }]);
    schoolUpi.getPayment.mockRejectedValueOnce(new Error("db down")).mockResolvedValueOnce(upiPayment("paid"));
    const r = await reconcilePendingPayments(NOW);
    expect(r.errors).toBe(1);
    expect(r.succeeded).toBe(1);
  });

  it("reports how many old PENDING payments need a human", async () => {
    mockCount.mockResolvedValue(3);
    const r = await reconcilePendingPayments(NOW);
    expect(r.staleNeedingReview).toBe(3);
  });
});
