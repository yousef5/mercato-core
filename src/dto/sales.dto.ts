import { z } from "zod";

// Custom date validation that accepts both date (YYYY-MM-DD) and datetime formats
const dateOrDatetime = z.string().refine((val) => {
  // Try parsing as date (YYYY-MM-DD) or datetime
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const datetimeRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
  if (dateRegex.test(val) || datetimeRegex.test(val)) {
    const date = new Date(val);
    return !isNaN(date.getTime());
  }
  return false;
}, { message: "Invalid date format. Use YYYY-MM-DD or ISO datetime" });

// Request DTOs (Query params)
export const salesReportQueryDto = z.object({
  from: dateOrDatetime.optional(),
  to: dateOrDatetime.optional(),
  user_name: z.string().optional(),
});

// Types
export type SalesReportQueryDto = z.infer<typeof salesReportQueryDto>;

// Response DTOs
export interface SalesOrderItemDto {
  productId: string;
  productName: string;
  quantity: number;
  priceAtPurchase: string;
}

export interface SalesOrderDto {
  orderId: string;
  userId: string;
  userName: string;
  userEmail: string;
  totalAmount: string;
  status: string;
  createdAt: Date;
  items: SalesOrderItemDto[];
}

export interface SalesSummaryDto {
  totalRevenue: string;
  totalOrders: number;
  period: {
    from: string | null;
    to: string | null;
  };
  filteredByUser: string | null;
}

export interface SalesReportResponseDto {
  summary: SalesSummaryDto;
  sales: SalesOrderDto[];
}
