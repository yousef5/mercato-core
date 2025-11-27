import { z } from "zod";

// Request DTOs
export const addPaymentMethodDto = z.object({
  paymentMethodId: z.string().min(1, "Payment method ID is required"),
});

// Types
export type AddPaymentMethodDto = z.infer<typeof addPaymentMethodDto>;

// Response DTOs
export interface PaymentMethodResponseDto {
  id: string;
  last4: string;
  brand: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
}
