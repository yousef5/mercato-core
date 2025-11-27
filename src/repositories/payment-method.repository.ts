import { db } from "../db";
import { paymentMethods } from "../db/schema";
import { eq, and } from "drizzle-orm";

export interface CreatePaymentMethodData {
  userId: string;
  stripePaymentMethodId: string;
  last4: string;
  brand: string;
  expMonth: number;
  expYear: number;
  isDefault?: number;
}

export interface PaymentMethodResult {
  id: string;
  userId: string;
  stripePaymentMethodId: string;
  last4: string;
  brand: string;
  expMonth: number;
  expYear: number;
  isDefault: number;
  createdAt: Date;
}

export const paymentMethodRepository = {
  async findByUserId(userId: string): Promise<PaymentMethodResult[]> {
    return db.query.paymentMethods.findMany({
      where: eq(paymentMethods.userId, userId),
    });
  },

  async findById(id: string): Promise<PaymentMethodResult | undefined> {
    return db.query.paymentMethods.findFirst({
      where: eq(paymentMethods.id, id),
    });
  },

  async findByIdAndUserId(
    id: string,
    userId: string
  ): Promise<PaymentMethodResult | undefined> {
    return db.query.paymentMethods.findFirst({
      where: and(
        eq(paymentMethods.id, id),
        eq(paymentMethods.userId, userId)
      ),
    });
  },

  async create(data: CreatePaymentMethodData): Promise<PaymentMethodResult> {
    const [newPaymentMethod] = await db
      .insert(paymentMethods)
      .values({
        ...data,
        isDefault: data.isDefault ?? 0,
      })
      .returning();
    return newPaymentMethod;
  },

  async delete(id: string): Promise<void> {
    await db.delete(paymentMethods).where(eq(paymentMethods.id, id));
  },

  async countByUserId(userId: string): Promise<number> {
    const methods = await db.query.paymentMethods.findMany({
      where: eq(paymentMethods.userId, userId),
    });
    return methods.length;
  },
};
