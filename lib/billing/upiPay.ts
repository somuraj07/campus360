/**
 * School plans are paid to the platform's own UPI account. The client itself lives in
 * lib/payments/upi/client.ts, shared with school fee collection.
 */
export { getPlatformUpi as getUpiPay, platformUpiProblem as upiConfigProblem, upiTestMode } from "@/lib/payments/upi/client";
