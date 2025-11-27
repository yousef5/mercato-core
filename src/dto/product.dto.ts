import { z } from "zod";

// Request DTOs
export const createProductDto = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  price: z.number().positive("Price must be positive"),
  stock: z.number().int().min(0, "Stock cannot be negative"),
});

export const updateProductDto = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  price: z.number().positive().optional(),
  stock: z.number().int().min(0).optional(),
});

// Types
export type CreateProductDto = z.infer<typeof createProductDto>;
export type UpdateProductDto = z.infer<typeof updateProductDto>;

// Response DTOs
export interface ProductResponseDto {
  id: string;
  name: string;
  description: string | null;
  price: string;
  stock: number;
  createdAt: Date;
}
