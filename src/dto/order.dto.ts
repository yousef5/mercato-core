import { z } from "zod";

// Request DTOs
export const orderItemDto = z.object({
  productId: z.string().uuid("Invalid product ID"),
  quantity: z.number().int().positive("Quantity must be positive"),
});

export const createOrderDto = z.object({
  items: z.array(orderItemDto).min(1, "At least one item is required"),
  paymentMethodId: z.string().uuid("Invalid payment method ID"),
});

// Types
export type OrderItemDto = z.infer<typeof orderItemDto>;
export type CreateOrderDto = z.infer<typeof createOrderDto>;

// Response DTOs
export interface OrderItemResponseDto {
  productId: string;
  productName: string;
  quantity: number;
  priceAtPurchase: string;
}

export interface OrderResponseDto {
  id: string;
  totalAmount: string;
  status: string;
  createdAt: Date;
}

export interface OrderWithItemsResponseDto extends OrderResponseDto {
  items: OrderItemResponseDto[];
}
