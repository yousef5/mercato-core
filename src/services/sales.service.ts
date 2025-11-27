import { orderRepository } from "../repositories";
import { SalesReportResponseDto } from "../dto";

export interface SalesReportFilters {
  from?: string;
  to?: string;
  userName?: string;
}

export const salesService = {
  async getSalesReport(
    filters: SalesReportFilters
  ): Promise<SalesReportResponseDto> {
    const repoFilters = {
      from: filters.from ? new Date(filters.from) : undefined,
      to: filters.to ? new Date(filters.to) : undefined,
      userName: filters.userName,
    };

    const salesData = await orderRepository.getSalesReport(repoFilters);

    // Get order items for each order
    const salesWithItems = await Promise.all(
      salesData.map(async (sale) => {
        const items = await orderRepository.getOrderItems(sale.orderId);
        return {
          ...sale,
          items,
        };
      })
    );

    // Calculate summary
    const totalRevenue = salesData.reduce(
      (sum, sale) => sum + Number(sale.totalAmount),
      0
    );
    const totalOrders = salesData.length;

    return {
      summary: {
        totalRevenue: totalRevenue.toFixed(2),
        totalOrders,
        period: {
          from: filters.from || null,
          to: filters.to || null,
        },
        filteredByUser: filters.userName || null,
      },
      sales: salesWithItems,
    };
  },
};
