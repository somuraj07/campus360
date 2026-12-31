/**
 * @jest-environment node
 */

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
export {};

const mockGetServerSession = jest.fn();
const mockStudentFindUnique = jest.fn();
const mockPaymentCreate = jest.fn();

jest.mock("next-auth", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

jest.mock("@/lib/auth/authOptions", () => ({}));

jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: {
    student: { findUnique: (...args: unknown[]) => mockStudentFindUnique(...args) },
    payment: { create: (...args: unknown[]) => mockPaymentCreate(...args) },
  },
}));

// Parent subscriptions are paid to the platform's own UPI account.
const mockPlatformUpiProblem = jest.fn();
const mockCreateUpiPayment = jest.fn();
jest.mock("@/lib/payments/upi/client", () => ({
  platformUpiProblem: () => mockPlatformUpiProblem(),
  getPlatformUpi: () => ({ createPayment: (...args: unknown[]) => mockCreateUpiPayment(...args) }),
}));

import { POST } from "@/app/api/parent/subscription/create-order/route";

const upiPayment = { id: "upi1", status: "pending", amount: 200, payAmount: 200.42 };

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/parent/subscription/create-order", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const studentSession = { user: { id: "u1", role: "STUDENT", studentId: "st1", email: "p@x.com" } };
const studentRow = {
  id: "st1",
  schoolId: "s1",
  phoneNo: "9876543210",
  fatherName: "Father",
  user: { name: "Parent Name", email: "p@x.com" },
  school: { billingMode: "PARENT_SUBSCRIPTION", parentSubscriptionAmount: 200 },
};

describe("POST /api/parent/subscription/create-order", () => {
  beforeEach(() => {
    mockGetServerSession.mockReset();
    mockStudentFindUnique.mockReset();
    mockPaymentCreate.mockReset();
    mockPlatformUpiProblem.mockReset().mockReturnValue(null);
    mockCreateUpiPayment.mockReset().mockResolvedValue(upiPayment);
  });

  it("returns 401 when the session isn't a student", async () => {
    mockGetServerSession.mockResolvedValue({ user: { id: "u1", role: "TEACHER" } });
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(401);
  });

  it("returns 404 when the student or school isn't found", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFindUnique.mockResolvedValue(null);
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(404);
  });

  it("returns 400 when the school is already on paid mode", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFindUnique.mockResolvedValue({ ...studentRow, school: { billingMode: "SCHOOL_PAID" } });
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(400);
  });

  it("returns 400 when the subscription amount is invalid", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFindUnique.mockResolvedValue({
      ...studentRow,
      school: { billingMode: "PARENT_SUBSCRIPTION", parentSubscriptionAmount: 0 },
    });
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(400);
  });

  it("returns 503 when the platform UPI account isn't configured", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFindUnique.mockResolvedValue(studentRow);
    mockPlatformUpiProblem.mockReturnValue("UPI_ID is not set");
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(503);
    expect(mockCreateUpiPayment).not.toHaveBeenCalled();
    expect(mockPaymentCreate).not.toHaveBeenCalled();
  });

  it("returns 503 when the UPI payment can't be created", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFindUnique.mockResolvedValue(studentRow);
    mockCreateUpiPayment.mockRejectedValue(new Error("NO_FREE_AMOUNT"));
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(503);
    expect(mockPaymentCreate).not.toHaveBeenCalled();
  });

  it("charges the school's configured price, ignoring an amount in the request", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFindUnique.mockResolvedValue(studentRow);
    mockPaymentCreate.mockResolvedValue({ id: "pay1" });
    const res = await POST(makeRequest({ amount: 1 }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.gateway).toBe("UPI_ONLINE");
    expect(json.amount).toBe(200);
    expect(json.payment).toEqual(upiPayment);
    expect(mockCreateUpiPayment).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 200, orderId: json.order_id, metadata: expect.objectContaining({ purpose: "PARENT_SUBSCRIPTION" }) })
    );
    expect(mockPaymentCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        purpose: "PARENT_SUBSCRIPTION",
        gateway: "UPI_ONLINE",
        status: "PENDING",
        upiPaymentId: "upi1",
        upiPayAmount: 200.42,
        transactionId: json.order_id,
      }),
    });
  });

  it("returns 500 when the database throws", async () => {
    mockGetServerSession.mockResolvedValue(studentSession);
    mockStudentFindUnique.mockRejectedValue(new Error("DB exploded"));
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(500);
  });
});
