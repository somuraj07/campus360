import { z } from "zod";
import { apiPost, validateApiResponse } from "./http";
import type { UpiCheckResult, UpiCheckoutPayment } from "@/app/_components/components/common/UpiCheckoutDialog";

export const CreateOrderResponseSchema = z
  .object({
    gateway: z.string().optional(),
    order_id: z.string().optional(),
    amount: z.union([z.number(), z.string()]).optional(),
    /** The UPI payment to show in the checkout dialog (QR, link, exact amount). */
    payment: z.object({ id: z.string() }).passthrough().optional(),
    details: z.string().optional(),
    error: z.string().optional(),
    message: z.string().optional(),
  })
  .passthrough();
export type CreateOrderResponse = z.infer<typeof CreateOrderResponseSchema>;

export type FeeSelection = Array<
  | { headType: "BASE_COMPONENT"; componentIndex: number; componentName?: string }
  | { headType: "EXTRA_FEE"; extraFeeId: string }
>;

type VerifyResponse = {
  status?: string;
  upi?: UpiCheckoutPayment;
  claim?: { result: string; triesLeft: number } | null;
  message?: string;
};

/**
 * Ask the server whether an online (UPI) payment has arrived; optionally claim it with the UTR
 * from the payer's UPI app, or simulate it in test mode.
 */
export async function checkOnlinePayment(orderId: string, action?: { action: "utr"; utr: string } | { action: "simulate" }): Promise<UpiCheckResult> {
  const { ok, data } = await apiPost<VerifyResponse>("/api/payment/verify", { order_id: orderId, ...(action ?? {}) });
  if (!ok) return { error: data?.message || "Could not check the payment. Please try again." };
  return { payment: data.upi, claim: data.claim ?? null };
}

export async function createPaymentOrder(
  endpoint: string,
  payload: {
    amount: number;
    return_path?: string;
    event_registration_id?: string;
    fee_selection?: FeeSelection;
  }
) {
  const result = await apiPost<CreateOrderResponse>(endpoint, payload);
  return {
    ...result,
    data: validateApiResponse(CreateOrderResponseSchema, result.data, "createPaymentOrder"),
  };
}
