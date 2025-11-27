import { beforeAll, afterAll, afterEach } from "bun:test";
import { db } from "../db";
import { users, products, orders, orderItems, paymentMethods, refreshTokens } from "../db/schema";

// Test database cleanup utilities
export async function cleanDatabase() {
  await db.delete(orderItems);
  await db.delete(orders);
  await db.delete(paymentMethods);
  await db.delete(refreshTokens);
  await db.delete(products);
  await db.delete(users);
}

// Test data factories
export function createTestUser(overrides = {}) {
  return {
    id: crypto.randomUUID(),
    email: `test-${Date.now()}@example.com`,
    name: "Test User",
    password: "$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4l1VQdDQNH6g8u.W", // "password123"
    role: "user" as const,
    stripeCustomerId: `cus_test_${Date.now()}`,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function createTestProduct(overrides = {}) {
  return {
    id: crypto.randomUUID(),
    name: `Test Product ${Date.now()}`,
    description: "A test product",
    price: "99.99",
    stock: 100,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function createTestOrder(userId: string, overrides = {}) {
  return {
    id: crypto.randomUUID(),
    userId,
    totalAmount: "199.98",
    status: "completed" as const,
    stripePaymentIntentId: `pi_test_${Date.now()}`,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

// Mock factories for external services
export function createMockStripeService() {
  return {
    createCustomer: async (email: string, name: string) => `cus_mock_${Date.now()}`,
    createPaymentIntent: async (amount: number, customerId: string, paymentMethodId: string) => ({
      id: `pi_mock_${Date.now()}`,
      status: "succeeded",
      amount,
    }),
    attachPaymentMethod: async (paymentMethodId: string, customerId: string) => ({
      id: paymentMethodId,
      customer: customerId,
    }),
    detachPaymentMethod: async (paymentMethodId: string) => ({}),
  };
}

// Response helpers for testing
export interface TestResponse {
  status: "success" | "error";
  data?: unknown;
  message?: string;
}

export function expectSuccess(response: TestResponse) {
  if (response.status !== "success") {
    throw new Error(`Expected success but got error: ${response.message}`);
  }
  return response.data;
}

export function expectError(response: TestResponse) {
  if (response.status !== "error") {
    throw new Error("Expected error but got success");
  }
  return response.message;
}
