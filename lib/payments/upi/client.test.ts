/**
 * @jest-environment node
 */
import { getPlatformUpi } from "@/lib/payments/upi/client";
import { upiDatabaseUrl } from "@/lib/payments/upi/merchantStore";

jest.mock("@/lib/db", () => ({ __esModule: true, default: {} }));

const ENV = process.env;
beforeEach(() => {
  process.env = { ...ENV, UPI_TEST_MODE: "1", UPI_ID: "school@okhdfcbank", UPI_PAYEE_NAME: "Test School" };
  globalThis.__upiClients = undefined;
});
afterAll(() => {
  process.env = ENV;
});

describe("UPI amounts with paise", () => {
  // The library's own check rejects the first four (floating point); the last three it accepts.
  it.each([1.1, 19.99, 4.35, 1234.56, 99.5, 500, 0.01 + 1])("accepts ₹%p", async (amount) => {
    const upi = getPlatformUpi();
    const payment = await upi.createPayment({ amount, orderId: `o-${amount}`, customer: "Asha" });
    expect(payment.amount).toBeCloseTo(amount, 5);
    const paise = Math.round((payment.payAmount - payment.amount) * 100);
    expect(paise).toBeGreaterThanOrEqual(1);
    expect(paise).toBeLessThanOrEqual(99);
    expect(payment.ref).toMatch(/^SCH[A-HJ-NP-Z2-9]{8}$/);
    expect(payment.qr).toContain("<svg");
    expect(payment.link).toContain(`am=${payment.payAmount.toFixed(2)}`);
  });

  it("confirms one of those payments like any other", async () => {
    const upi = getPlatformUpi();
    const payment = await upi.createPayment({ amount: 19.99, orderId: "o1" });
    expect((await upi.simulatePayment(payment.id)).status).toBe("paid");
  });

  it("still rejects amounts with more than 2 decimals or below ₹1", async () => {
    const upi = getPlatformUpi();
    await expect(upi.createPayment({ amount: 10.005 })).rejects.toMatchObject({ code: "BAD_AMOUNT" });
    await expect(upi.createPayment({ amount: 0.5 })).rejects.toMatchObject({ code: "BAD_AMOUNT" });
    await expect(upi.createPayment({ amount: NaN })).rejects.toMatchObject({ code: "BAD_AMOUNT" });
  });
});

describe("upiDatabaseUrl", () => {
  it("prefers the pooled DATABASE_URL over DIRECT_URL, and an explicit UPI_DATABASE_URL over both", () => {
    process.env.DATABASE_URL = "postgresql://pooled";
    process.env.DIRECT_URL = "postgresql://direct";
    delete process.env.UPI_DATABASE_URL;
    expect(upiDatabaseUrl()).toBe("postgresql://pooled");
    process.env.UPI_DATABASE_URL = "postgresql://own";
    expect(upiDatabaseUrl()).toBe("postgresql://own");
  });
});
