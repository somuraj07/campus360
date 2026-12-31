/**
 * @jest-environment node
 */
import { settleOnlinePayment } from "@/lib/payments/settleOnlinePayment";
import type { Payment as UpiPayment } from "codemode-upi-pay";

const mockFindUnique = jest.fn();
const tx = {
  payment: { updateMany: jest.fn() },
  paymentAuditLog: { create: jest.fn() },
  parentSubscription: { findFirst: jest.fn(), create: jest.fn() },
  eventRegistration: { update: jest.fn(), updateMany: jest.fn() },
  studentFee: { update: jest.fn() },
  $queryRaw: jest.fn(),
};

jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: { payment: { findUnique: (...a: unknown[]) => mockFindUnique(...a) } },
}));
jest.mock("@/lib/db/tenantContext", () => ({
  runInTenantScope: (_s: string, fn: () => unknown) => fn(),
  tenantDb: { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) },
}));
const mockAudit = jest.fn();
jest.mock("@/lib/fees/paymentAudit", () => ({ recordPaymentAudit: (...a: unknown[]) => mockAudit(...a) }));
const mockReceipt = jest.fn();
jest.mock("@/lib/fees/receiptNumber", () => ({ ensureReceiptNo: (...a: unknown[]) => mockReceipt(...a) }));
const mockInvalidate = jest.fn();
jest.mock("@/lib/fees/feeListServerCache", () => ({ invalidateFeeListServerCaches: (...a: unknown[]) => mockInvalidate(...a) }));
const mockNotify = jest.fn().mockResolvedValue(undefined);
jest.mock("@/lib/notificationService", () => ({ createNotification: (...a: unknown[]) => mockNotify(...a) }));

const actor = { userId: null, name: "test", role: "SYSTEM" };

const upi = (over: Partial<UpiPayment> = {}): UpiPayment =>
  ({
    id: "upi1",
    status: "paid",
    amount: 500,
    payAmount: 500.37,
    paidAmount: 500.37,
    utr: "123456789012",
    matchedBy: "amount",
    expiresAt: new Date().toISOString(),
    ...over,
  }) as UpiPayment;

const row = (over: Record<string, unknown> = {}) => ({
  id: "pay1",
  studentId: "stu1",
  amount: 500,
  status: "PENDING",
  purpose: "FEES",
  eventRegistrationId: null,
  student: { schoolId: "s1", userId: "user1" },
  ...over,
});

describe("settleOnlinePayment", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFindUnique.mockResolvedValue(row());
    tx.payment.updateMany.mockResolvedValue({ count: 1 });
    tx.$queryRaw.mockResolvedValue([{ amountPaid: 1000, finalFee: 3000 }]);
  });

  it("does nothing while the UPI payment is still pending", async () => {
    expect(await settleOnlinePayment(upi({ status: "pending" }), actor)).toBe("PENDING");
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it("returns UNKNOWN for a UPI payment with no Payment row", async () => {
    mockFindUnique.mockResolvedValue(null);
    expect(await settleOnlinePayment(upi(), actor)).toBe("UNKNOWN");
  });

  it("returns ALREADY without writing when the payment is already SUCCESS", async () => {
    mockFindUnique.mockResolvedValue(row({ status: "SUCCESS" }));
    expect(await settleOnlinePayment(upi(), actor)).toBe("ALREADY");
    expect(tx.payment.updateMany).not.toHaveBeenCalled();
  });

  it("credits the fee once, with the UTR, a receipt number and an audit row", async () => {
    expect(await settleOnlinePayment(upi(), actor)).toBe("SUCCESS");
    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "pay1", status: { in: ["PENDING", "FAILED"] } },
      data: { status: "SUCCESS", upiUtr: "123456789012", upiPayAmount: 500.37 },
    });
    // Credits the asked amount (500), not what arrived with the identifying paise.
    expect(tx.studentFee.update).toHaveBeenCalledWith({
      where: { studentId: "stu1" },
      data: { amountPaid: 1500, remainingFee: 1500 },
    });
    expect(mockReceipt).toHaveBeenCalledWith(tx, "s1", "pay1");
    expect(mockAudit).toHaveBeenCalledTimes(1);
    expect(mockInvalidate).toHaveBeenCalledWith("s1");
    expect(mockNotify).toHaveBeenCalledWith("user1", "FEES", "Payment received", expect.any(String));
  });

  it("never credits twice when a concurrent caller already flipped the payment", async () => {
    tx.payment.updateMany.mockResolvedValue({ count: 0 });
    expect(await settleOnlinePayment(upi(), actor)).toBe("ALREADY");
    expect(tx.studentFee.update).not.toHaveBeenCalled();
    expect(mockAudit).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("marks the workshop registration PAID instead of touching the fee", async () => {
    mockFindUnique.mockResolvedValue(row({ eventRegistrationId: "reg1" }));
    expect(await settleOnlinePayment(upi(), actor)).toBe("SUCCESS");
    expect(tx.eventRegistration.update).toHaveBeenCalledWith({
      where: { id: "reg1" },
      data: { paymentStatus: "PAID", paymentId: "pay1" },
    });
    expect(tx.studentFee.update).not.toHaveBeenCalled();
  });

  it("reads the fee totals from a locked row, so a second payment landing now can't be lost", async () => {
    await settleOnlinePayment(upi(), actor);
    const sql = (tx.$queryRaw.mock.calls[0][0] as string[]).join("?");
    expect(sql).toMatch(/"StudentFee"[\s\S]*FOR UPDATE/);
  });

  it("never un-pays a workshop another checkout already paid for", async () => {
    mockFindUnique.mockResolvedValue(row({ eventRegistrationId: "reg1" }));
    expect(await settleOnlinePayment(upi({ status: "underpaid", paidAmount: 300 }), actor)).toBe("UNDERPAID");
    expect(tx.eventRegistration.updateMany).toHaveBeenCalledWith({
      where: { id: "reg1", paymentStatus: { not: "PAID" } },
      data: { paymentStatus: "FAILED" },
    });
    expect(tx.eventRegistration.update).not.toHaveBeenCalled();
  });

  it("starts a parent subscription after the latest existing period", async () => {
    const end = new Date(Date.now() + 10 * 86_400_000);
    mockFindUnique.mockResolvedValue(row({ purpose: "PARENT_SUBSCRIPTION", amount: 200 }));
    tx.parentSubscription.findFirst.mockResolvedValue({ currentPeriodEnd: end });
    expect(await settleOnlinePayment(upi(), actor)).toBe("SUCCESS");
    const data = tx.parentSubscription.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ studentId: "stu1", schoolId: "s1", status: "ACTIVE", amount: 200, paymentId: "pay1" });
    expect(data.startedAt.getTime()).toBe(end.getTime());
    expect(data.currentPeriodEnd.getTime()).toBe(end.getTime() + 365 * 86_400_000);
    expect(tx.studentFee.update).not.toHaveBeenCalled();
    expect(mockReceipt).not.toHaveBeenCalled();
  });

  it("marks an underpaid payment FAILED and credits nothing", async () => {
    expect(await settleOnlinePayment(upi({ status: "underpaid", paidAmount: 300 }), actor)).toBe("UNDERPAID");
    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "pay1", status: "PENDING" },
      data: { status: "FAILED", upiUtr: "123456789012" },
    });
    expect(tx.studentFee.update).not.toHaveBeenCalled();
    expect(mockAudit).toHaveBeenCalledWith(tx, expect.objectContaining({ summary: expect.stringMatching(/underpaid/) }));
  });
});
