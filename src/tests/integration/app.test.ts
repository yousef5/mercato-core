import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { db } from "../../db";
import { users, products, orders, orderItems, paymentMethods, refreshTokens } from "../../db/schema";
import bcrypt from "bcryptjs";
import { like } from "drizzle-orm";

// Test configuration
const BASE_URL = "http://localhost:3000";

// Helper to make requests
async function request(
  path: string,
  options: RequestInit & { cookies?: string } = {}
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (options.cookies) {
    headers["Cookie"] = options.cookies;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json();
  return { status: response.status, data, headers: response.headers };
}

// Extract cookies from response
function extractCookies(headers: Headers): string {
  const setCookies = headers.getSetCookie();
  return setCookies.map((c) => c.split(";")[0]).join("; ");
}

// Test data with unique timestamp
const timestamp = Date.now();

const testAdmin = {
  email: `integration-admin-${timestamp}@example.com`,
  password: "AdminPassword123!",
  name: "Integration Test Admin",
};

const testUser = {
  email: `integration-user-${timestamp}@example.com`,
  password: "UserPassword123!",
  name: "Integration Test User",
};

let adminCookies = "";
let userCookies = "";
let testProductId = "";

describe("API Integration Tests", () => {
  beforeAll(async () => {
    // Create admin user directly in DB
    const adminHashedPassword = await bcrypt.hash(testAdmin.password, 12);
    await db.insert(users).values({
      email: testAdmin.email,
      password: adminHashedPassword,
      name: testAdmin.name,
      role: "admin",
      stripeCustomerId: `cus_test_admin_${timestamp}`,
    });

    // Create regular user directly in DB (bypassing Stripe)
    const userHashedPassword = await bcrypt.hash(testUser.password, 12);
    await db.insert(users).values({
      email: testUser.email,
      password: userHashedPassword,
      name: testUser.name,
      role: "user",
      stripeCustomerId: `cus_test_user_${timestamp}`,
    });
  });

  afterAll(async () => {
    // Clean up test data
    await db.delete(orderItems);
    await db.delete(orders);
    await db.delete(paymentMethods);
    await db.delete(refreshTokens);
    await db.delete(products).where(like(products.name, "Integration Test%"));
    await db.delete(users).where(like(users.email, `%${timestamp}%`));
  });

  describe("Health Check", () => {
    test("GET /health should return ok status", async () => {
      const { status, data } = await request("/health");

      expect(status).toBe(200);
      expect(data.status).toBe("ok");
      expect(data.timestamp).toBeDefined();
    });
  });

  describe("Authentication", () => {
    test("POST /api/auth/login should authenticate admin", async () => {
      const { status, data, headers } = await request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: testAdmin.email,
          password: testAdmin.password,
        }),
      });

      expect(status).toBe(200);
      expect(data.status).toBe("success");
      expect(data.data.user.role).toBe("admin");
      expect(data.data.expiresIn).toBe(900);

      adminCookies = extractCookies(headers);
      expect(adminCookies).toContain("accessToken");
      expect(adminCookies).toContain("refreshToken");
    });

    test("POST /api/auth/login should authenticate user", async () => {
      const { status, data, headers } = await request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: testUser.email,
          password: testUser.password,
        }),
      });

      expect(status).toBe(200);
      expect(data.status).toBe("success");
      expect(data.data.user.email).toBe(testUser.email);

      userCookies = extractCookies(headers);
    });

    test("POST /api/auth/login should reject invalid credentials", async () => {
      const { status, data } = await request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: testUser.email,
          password: "wrongpassword",
        }),
      });

      expect(status).toBe(401);
      expect(data.status).toBe("error");
    });

    test("GET /api/auth/me should return current user", async () => {
      const { status, data } = await request("/api/auth/me", {
        method: "GET",
        cookies: userCookies,
      });

      expect(status).toBe(200);
      expect(data.status).toBe("success");
      expect(data.data.user.email).toBe(testUser.email);
    });

    test("GET /api/auth/me should reject unauthenticated request", async () => {
      const { status, data } = await request("/api/auth/me", {
        method: "GET",
      });

      expect(status).toBe(401);
      expect(data.status).toBe("error");
    });

    test("POST /api/auth/refresh should refresh access token", async () => {
      const { status, data, headers } = await request("/api/auth/refresh", {
        method: "POST",
        cookies: userCookies,
      });

      expect(status).toBe(200);
      expect(data.status).toBe("success");
      expect(data.data.expiresIn).toBe(900);

      // Update cookies with new access token
      const newCookies = extractCookies(headers);
      if (newCookies) {
        const refreshToken = userCookies.split("; ").find(c => c.startsWith("refreshToken"));
        if (refreshToken) {
          userCookies = newCookies + "; " + refreshToken;
        }
      }
    });
  });

  describe("Products (Public)", () => {
    test("GET /api/products should return product list", async () => {
      const { status, data } = await request("/api/products");

      expect(status).toBe(200);
      expect(data.status).toBe("success");
      expect(Array.isArray(data.data)).toBe(true);
    });
  });

  describe("Products (Admin)", () => {
    test("POST /api/admin/products should create product (admin only)", async () => {
      const newProduct = {
        name: "Integration Test Product",
        description: "A product for testing",
        price: 49.99,
        stock: 100,
      };

      const { status, data } = await request("/api/admin/products", {
        method: "POST",
        cookies: adminCookies,
        body: JSON.stringify(newProduct),
      });

      expect(status).toBe(201);
      expect(data.status).toBe("success");
      expect(data.data.product.name).toBe(newProduct.name);
      expect(data.data.product.price).toBe("49.99");
      expect(data.data.product.stock).toBe(100);

      testProductId = data.data.product.id;
    });

    test("POST /api/admin/products should reject non-admin users", async () => {
      const { status, data } = await request("/api/admin/products", {
        method: "POST",
        cookies: userCookies,
        body: JSON.stringify({
          name: "Unauthorized Product",
          price: 9.99,
          stock: 10,
        }),
      });

      expect(status).toBe(403);
      expect(data.status).toBe("error");
    });

    test("GET /api/products/:id should return specific product", async () => {
      // Ensure we have a valid product ID from previous test
      expect(testProductId).toBeTruthy();

      const { status, data } = await request(`/api/products/${testProductId}`);

      expect(status).toBe(200);
      expect(data.status).toBe("success");
      expect(data.data.id).toBe(testProductId);
      expect(data.data.name).toBe("Integration Test Product");
    });

    test("PUT /api/admin/products/:id should update product (admin only)", async () => {
      expect(testProductId).toBeTruthy();

      const { status, data } = await request(`/api/admin/products/${testProductId}`, {
        method: "PUT",
        cookies: adminCookies,
        body: JSON.stringify({
          price: 59.99,
          stock: 150,
        }),
      });

      expect(status).toBe(200);
      expect(data.status).toBe("success");
      expect(data.data.product.price).toBe("59.99");
      expect(data.data.product.stock).toBe(150);
    });

    test("DELETE /api/admin/products/:id should delete product (admin only)", async () => {
      // Create a product to delete
      const { data: createData, status: createStatus } = await request("/api/admin/products", {
        method: "POST",
        cookies: adminCookies,
        body: JSON.stringify({
          name: "Integration Test Product to Delete",
          price: 19.99,
          stock: 10,
        }),
      });

      expect(createStatus).toBe(201);
      const productToDeleteId = createData.data.product.id;

      const { status, data } = await request(`/api/admin/products/${productToDeleteId}`, {
        method: "DELETE",
        cookies: adminCookies,
      });

      expect(status).toBe(200);
      expect(data.status).toBe("success");

      // Verify product is deleted
      const { status: getStatus } = await request(`/api/products/${productToDeleteId}`);
      expect(getStatus).toBe(404);
    });
  });

  describe("Input Validation", () => {
    test("POST /api/auth/signup should validate email format", async () => {
      const { status, data } = await request("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          email: "invalid-email",
          password: "password123",
          name: "Test",
        }),
      });

      expect(status).toBe(400);
      expect(data.status).toBe("error");
    });

    test("POST /api/auth/signup should validate password length", async () => {
      const { status, data } = await request("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          email: `valid-${Date.now()}@example.com`,
          password: "short",
          name: "Test",
        }),
      });

      expect(status).toBe(400);
      expect(data.status).toBe("error");
    });

    test("POST /api/admin/products should validate required fields", async () => {
      const { status, data } = await request("/api/admin/products", {
        method: "POST",
        cookies: adminCookies,
        body: JSON.stringify({
          // Missing name, price, stock
        }),
      });

      expect(status).toBe(400);
      expect(data.status).toBe("error");
    });

    test("POST /api/admin/products should validate price is positive", async () => {
      const { status, data } = await request("/api/admin/products", {
        method: "POST",
        cookies: adminCookies,
        body: JSON.stringify({
          name: "Invalid Product",
          price: -10,
          stock: 10,
        }),
      });

      expect(status).toBe(400);
      expect(data.status).toBe("error");
    });

    test("POST /api/admin/products should validate stock is non-negative", async () => {
      const { status, data } = await request("/api/admin/products", {
        method: "POST",
        cookies: adminCookies,
        body: JSON.stringify({
          name: "Invalid Product",
          price: 10,
          stock: -5,
        }),
      });

      expect(status).toBe(400);
      expect(data.status).toBe("error");
    });
  });

  describe("404 Handling", () => {
    test("GET /nonexistent should return 404", async () => {
      const { status, data } = await request("/nonexistent");

      expect(status).toBe(404);
      expect(data.status).toBe("error");
      expect(data.message).toContain("not found");
    });

    test("GET /api/products/:nonexistent should return 404", async () => {
      const { status, data } = await request("/api/products/00000000-0000-0000-0000-000000000000");

      expect(status).toBe(404);
      expect(data.status).toBe("error");
    });
  });

  describe("Logout", () => {
    test("POST /api/auth/logout should clear session", async () => {
      // First login to get fresh cookies
      const { headers: loginHeaders } = await request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: testUser.email,
          password: testUser.password,
        }),
      });

      const freshCookies = extractCookies(loginHeaders);

      const { status, data } = await request("/api/auth/logout", {
        method: "POST",
        cookies: freshCookies,
      });

      expect(status).toBe(200);
      expect(data.status).toBe("success");
      expect(data.message).toContain("Logged out");
    });
  });
});
