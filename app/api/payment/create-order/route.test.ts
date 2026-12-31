/**
 * @jest-environment node
 */
import { POST } from "@/app/api/payment/create-order/route";

// Rate limiting has its own dedicated tests (lib/rateLimit.test.ts). Mocked here
// so this suite doesn't exercise real Upstash Redis (this repo's .env carries a
// live Upstash instance) and isn't affected by call-count state across test runs.
jest.mock("@/lib/rateLimit", () => ({
  rateLimit: jest.fn().mockResolvedValue({ allowed: true, remaining: 19, resetInSeconds: 600 }),
  rateLimitKey: (...parts: string[]) => parts.join(":"),
}));

jest.mock("@/lib/db/tenantContext", () => ({
  runInTenantScope: (schoolId: string, fn: (id: string) => unknown) => fn(schoolId),
  runInOptionalTenantScope: (_schoolId: unknown, fn: () => unknown) => fn(),
  tenantDb: new Proxy({}, { get: (_t, p) => (jest.requireMock("@/lib/db").default as Record<string | symbol, unknown>)[p] }),
}));

const mockGetServerSession = jest.fn();
const mockStudentFeeFindUnique = jest.fn();
const mockStudentFindUnique = jest.fn();
const mockClassFeeStructureFindUnique = jest.fn();
const mockExtraFeeFindMany = jest.fn();
const mockPaymentFeeAllocationFindMany = jest.fn();
const mockSchoolSettingsFindUnique = jest.fn();
const mockTransaction = jest.fn();
const mockRegistrationFindFirst = jest.fn();
const mockGetSchoolUpi = jest.fn();
const mockCreateUpiPayment = jest.fn();

jest.mock("@/lib/payments/upi/client", () => ({
  getSchoolUpi: (...args: unknown[]) => mockGetSchoolUpi(...args),
}));

const upiPayment = {
  id: "upi1",
  status: "pending",
  amount: 250,
  payAmount: 250.37,
  ref: "FEEK7Q2M9XH",
  expiresAt: "2026-11-16T10:15:00.000Z",
};

jest.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

jest.mock("@/lib/auth/authOptions", () => ({}));

jest.mock("@/lib/fees/studentTuitionFromStructure", () => ({
  structureMultiplierAfterDiscount: () => 1,
}));

jest.mock("@/lib/fees/extraFeeResidencyScope", () => ({
  extraFeeAppliesToStudent: () => true,
}));

jest.mock("@/lib/students/studentRte", () => ({
  isStudentRte: () => false,
  isTuitionNamedExtraFee: () => false,
}));

jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: {
    studentFee: { findUnique: (...args: unknown[]) => mockStudentFeeFindUnique(...args) },
    student: { findUnique: (...args: unknown[]) => mockStudentFindUnique(...args) },
    classFeeStructure: { findUnique: (...args: unknown[]) => mockClassFeeStructureFindUnique(...args) },
    extraFee: { findMany: (...args: unknown[]) => mockExtraFeeFindMany(...args) },
    paymentFeeAllocation: { findMany: (...args: unknown[]) => mockPaymentFeeAllocationFindMany(...args) },
    schoolSettings: { findUnique: (...args: unknown[]) => mockSchoolSettingsFindUnique(...args) },
    eventRegistration: { findFirst: (...args: unknown[]) => mockRegistrationFindFirst(...args) },
    $transaction: (...args: unknown[]) => mockTransaction(...args),
  },
}));

const request = (body: unknown) =>
  new Request("http://localhost/api/payment/create-order", {
    method: "POST",
    body: JSON.stringify(body),
  });

const studentSession = {
  user: { id: "u1", role: "STUDENT", studentId: "stu1", email: "student@example.com" },
};

const baseStudent = {
  id: "stu1",
  schoolId: "s1",
  classId: "c1",
  residencyType: "Day Scholar",
  class: { id: "c1", section: "A" },
  phoneNo: "9876543210",
  fatherName: "Father Name",
  user: { name: "Student Name", email: "student@example.com" },
};

describe("POST /api/payment/create-order", () => {
  beforeEach(() => {
    mockGetServerSession.mockReset();
    mockStudentFeeFindUnique.mockReset();
    mockStudentFindUnique.mockReset().mockResolvedValue(baseStudent);
    mockClassFeeStructureFindUnique.mockReset().mockResolvedValue(null);
    mockExtraFeeFindMany.mockReset().mockResolvedValue([]);
    mockPaymentFeeAllocationFindMany.mockReset().mockResolvedValue([]);
    mockSchoolSettingsFindUnique.mockReset();
    mockTransaction.mockReset();
    mockRegistrationFindFirst.mockReset().mockResolvedValue({ paymentStatus: "PENDING", event: { amount: 100 } });
    mockCreateUpiPayment.mockReset().mockResolvedValue(upiPayment);
    mockGetSchoolUpi.mockReset().mockResolvedValue({ ok: true, upi: { createPayment: mockCreateUpiPayment } });
  });

  it("returns 401 when no session", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const res = await POST(request({ amount: 100 }));
    expect(res.status).toBe(401);
  });

  it("returns 403 for non-student sessions", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", role: "TEACHER" } });
    const res = await POST(request({ amount: 100 }));
    expect(res.status).toBe(403);
  });

  it("returns 400 when amount is invalid", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    const res = await POST(request({ amount: 0 }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when amount exceeds the remaining fee", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFeeFindUnique.mockResolvedValue({ remainingFee: 50 });
    const res = await POST(request({ amount: 100 }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/cannot exceed remaining fee/i);
  });

  it("returns 404 when the student is not found", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFeeFindUnique.mockResolvedValue({ remainingFee: 1000 });
    mockStudentFindUnique.mockResolvedValue(null);
    const res = await POST(request({ amount: 100 }));
    expect(res.status).toBe(404);
  });

  it("returns 404 when the student has no fee record for a fee payment", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFeeFindUnique
      .mockResolvedValueOnce({ remainingFee: 1000 })
      .mockResolvedValueOnce(null);
    mockStudentFindUnique.mockResolvedValue(baseStudent);
    const res = await POST(
      request({ amount: 100, fee_selection: [{ headType: "BASE_COMPONENT", componentIndex: 0 }] })
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 when no fee heads are selected", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFeeFindUnique
      .mockResolvedValueOnce({ remainingFee: 1000 })
      .mockResolvedValueOnce({ amountPaid: 0, finalFee: 1000, totalFee: 1000, remainingFee: 1000, discountPercent: 0 });
    mockStudentFindUnique.mockResolvedValue(baseStudent);
    const res = await POST(request({ amount: 100, fee_selection: [] }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/select at least one fee type/i);
  });

  it("returns 503 when the school hasn't set up its UPI account", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockGetSchoolUpi.mockResolvedValue({ ok: false, reason: "The school hasn't set up online payments yet." });
    const res = await POST(request({ amount: 100, event_registration_id: "reg1" }));
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.details).toMatch(/hasn't set up online payments/i);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("returns 503 with a retry message when no unique amount is free", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockCreateUpiPayment.mockRejectedValue(Object.assign(new Error("busy"), { code: "NO_FREE_AMOUNT" }));
    const res = await POST(request({ amount: 100, event_registration_id: "reg1" }));
    expect(res.status).toBe(503);
    expect((await res.json()).details).toMatch(/try again in a few minutes/i);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("returns 400 when the UPI library rejects the amount", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockCreateUpiPayment.mockRejectedValue(Object.assign(new Error("bad"), { code: "BAD_AMOUNT" }));
    const res = await POST(request({ amount: 100, event_registration_id: "reg1" }));
    expect(res.status).toBe(400);
  });

  it("refuses a workshop amount that isn't the workshop's price", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockRegistrationFindFirst.mockResolvedValue({ paymentStatus: "PENDING", event: { amount: 500 } });
    const res = await POST(request({ amount: 1, event_registration_id: "reg1" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/500\.00/);
    expect(mockCreateUpiPayment).not.toHaveBeenCalled();
  });

  it("refuses another student's registration, and one that is already paid", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockRegistrationFindFirst.mockResolvedValue(null);
    expect((await POST(request({ amount: 100, event_registration_id: "reg9" }))).status).toBe(404);
    expect(mockRegistrationFindFirst.mock.calls[0][0].where).toEqual({ id: "reg9", studentId: "stu1" });

    mockRegistrationFindFirst.mockResolvedValue({ paymentStatus: "PAID", event: { amount: 100 } });
    expect((await POST(request({ amount: 100, event_registration_id: "reg1" }))).status).toBe(400);
    expect(mockCreateUpiPayment).not.toHaveBeenCalled();
  });

  it("creates a pending payment for an event/workshop order, skipping fee allocation logic", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockRegistrationFindFirst.mockResolvedValue({ paymentStatus: "FAILED", event: { amount: 250 } });
    const paymentCreate = jest.fn().mockResolvedValue({ id: "pay1" });
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => unknown) => {
      const tx = {
        payment: { create: paymentCreate },
        paymentFeeAllocation: { createMany: jest.fn() },
      };
      return cb(tx);
    });

    const res = await POST(request({ amount: 250, event_registration_id: "reg1" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.gateway).toBe("UPI_ONLINE");
    expect(json.payment).toEqual(upiPayment);
    expect(json.amount).toBe(250);
    expect(mockGetSchoolUpi).toHaveBeenCalledWith("s1");
    expect(mockCreateUpiPayment).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 250, orderId: json.order_id, metadata: expect.objectContaining({ purpose: "EVENT" }) })
    );
    expect(paymentCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        gateway: "UPI_ONLINE",
        status: "PENDING",
        upiPaymentId: "upi1",
        upiPayAmount: 250.37,
        transactionId: json.order_id,
        eventRegistrationId: "reg1",
      }),
    });
    // Fee-record lookups should never run for an event/workshop payment.
    expect(mockStudentFeeFindUnique).not.toHaveBeenCalled();
  });

  it("creates a pending payment with proportional per-head allocations for a fee payment", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFeeFindUnique
      .mockResolvedValueOnce({ remainingFee: 1000 })
      .mockResolvedValueOnce({ amountPaid: 0, finalFee: 1000, totalFee: 1000, remainingFee: 1000, discountPercent: 0 });
    mockStudentFindUnique.mockResolvedValue(baseStudent);
    mockClassFeeStructureFindUnique.mockResolvedValue({
      components: [{ name: "Tuition", amount: 1000 }],
    });
    let createdAllocations: unknown[] = [];
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => unknown) => {
      const tx = {
        payment: {
          create: jest.fn().mockResolvedValue({ id: "pay1" }),
        },
        paymentFeeAllocation: {
          createMany: jest.fn((args: { data: unknown[] }) => {
            createdAllocations = args.data;
          }),
        },
      };
      return cb(tx);
    });

    const res = await POST(
      request({
        amount: 300,
        fee_selection: [{ headType: "BASE_COMPONENT", componentIndex: 0 }],
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.payment).toEqual(upiPayment);
    expect(createdAllocations).toEqual([
      expect.objectContaining({
        headType: "BASE_COMPONENT",
        componentIndex: 0,
        allocatedAmount: 300,
      }),
    ]);
  });
});
