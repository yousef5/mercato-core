import { db } from "../db";
import { orders, orderItems, users, products } from "../db/schema";
import { eq, and, gte, lte, sql } from "drizzle-orm";

export interface CreateOrderData {
  userId: string;
  totalAmount: string;
  stripePaymentIntentId: string;
  status: string;
}

export interface CreateOrderItemData {
  orderId: string;
  productId: string;
  quantity: number;
  priceAtPurchase: string;
}

export interface OrderResult {
  id: string;
  userId: string;
  totalAmount: string;
  stripePaymentIntentId: string | null;
  status: string;
  createdAt: Date;
}

export interface OrderWithItemsResult extends OrderResult {
  items: {
    productId: string;
    product: {
      id: string;
      name: string;
      description: string | null;
      price: string;
      stock: number;
      createdAt: Date;
      updatedAt: Date;
    };
    quantity: number;
    priceAtPurchase: string;
  }[];
}

export interface SalesReportFilters {
  from?: Date;
  to?: Date;
  userName?: string;
}

export interface SalesOrderResult {
  orderId: string;
  userId: string;
  userName: string;
  userEmail: string;
  totalAmount: string;
  status: string;
  createdAt: Date;
}

export const orderRepository = {
  async findByUserId(userId: string): Promise<OrderWithItemsResult[]> {
    return db.query.orders.findMany({
      where: eq(orders.userId, userId),
      with: {
        items: {
          with: {
            product: true,
          },
        },
      },
      orderBy: (orders, { desc }) => [desc(orders.createdAt)],
    }) as Promise<OrderWithItemsResult[]>;
  },

  async findById(id: string): Promise<OrderResult | undefined> {
    return db.query.orders.findFirst({
      where: eq(orders.id, id),
    });
  },

  async create(data: CreateOrderData): Promise<OrderResult> {
    const [order] = await db
      .insert(orders)
      .values(data)
      .returning();
    return order;
  },

  async createOrderItem(data: CreateOrderItemData): Promise<void> {
    await db.insert(orderItems).values(data);
  },

  async getSalesReport(filters: SalesReportFilters): Promise<SalesOrderResult[]> {
    const conditions = [eq(orders.status, "completed")];

    if (filters.from) {
      conditions.push(gte(orders.createdAt, filters.from));
    }

    if (filters.to) {
      conditions.push(lte(orders.createdAt, filters.to));
    }

    if (filters.userName) {
      return db
        .select({
          orderId: orders.id,
          userId: orders.userId,
          userName: users.name,
          userEmail: users.email,
          totalAmount: orders.totalAmount,
          status: orders.status,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .innerJoin(users, eq(orders.userId, users.id))
        .where(
          and(
            ...conditions,
            sql`LOWER(${users.name}) LIKE LOWER(${"%" + filters.userName + "%"})`
          )
        )
        .orderBy(orders.createdAt);
    }

    return db
      .select({
        orderId: orders.id,
        userId: orders.userId,
        userName: users.name,
        userEmail: users.email,
        totalAmount: orders.totalAmount,
        status: orders.status,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .where(and(...conditions))
      .orderBy(orders.createdAt);
  },

  async getOrderItems(orderId: string): Promise<
    {
      productId: string;
      productName: string;
      quantity: number;
      priceAtPurchase: string;
    }[]
  > {
    return db
      .select({
        productId: orderItems.productId,
        productName: products.name,
        quantity: orderItems.quantity,
        priceAtPurchase: orderItems.priceAtPurchase,
      })
      .from(orderItems)
      .innerJoin(products, eq(orderItems.productId, products.id))
      .where(eq(orderItems.orderId, orderId));
  },
};
