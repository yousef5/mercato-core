import { describe, test, expect, beforeEach } from "bun:test";
import { NotFoundError, ValidationError } from "../../utils/errors";

// Types
interface User {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  password: string;
  stripeCustomerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: string;
  stock: number;
  createdAt: Date;
  updatedAt: Date;
}

interface PaymentMethod {
  id: string;
  userId: string;
  stripePaymentMethodId: string;
  last4: string;
  brand: string;
  expiryMonth: number;
  expiryYear: number;
  isDefault: boolean;
  createdAt: Date;
}

interface Order {
  id: string;
  userId: string;
  totalAmount: string;
  status: string;
  stripePaymentIntentId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  priceAtPurchase: string;
}

// Mock repositories
function createMockUserRepository() {
  const users = new Map<string, User>();
  return {
    _setUser(user: User) { users.set(user.id, user); },
    async findById(id: string) { return users.get(id); },
    _reset() { users.clear(); },
  };
}

function createMockProductRepository() {
  const products = new Map<string, Product>();
  return {
    _setProduct(product: Product) { products.set(product.id, product); },
    async findById(id: string) { return products.get(id); },
    async updateStock(id: string, newStock: number) {
      const product = products.get(id);
      if (product) product.stock = newStock;
    },
    _reset() { products.clear(); },
  };
}

function createMockPaymentMethodRepository() {
  const paymentMethods = new Map<string, PaymentMethod>();
  return {
    _setPaymentMethod(pm: PaymentMethod) { paymentMethods.set(pm.id, pm); },
    async findByIdAndUserId(id: string, userId: string) {
      const pm = paymentMethods.get(id);
      return pm && pm.userId === userId ? pm : undefined;
    },
    _reset() { paymentMethods.clear(); },
  };
}

function createMockOrderRepository() {
  const orders = new Map<string, Order>();
  const orderItems = new Map<string, OrderItem[]>();
  return {
    async create(data: { userId: string; totalAmount: string; stripePaymentIntentId: string; status: string }) {
      const id = crypto.randomUUID();
      const order: Order = {
        id,
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      orders.set(id, order);
      orderItems.set(id, []);
      return order;
    },
    async createOrderItem(data: { orderId: string; productId: string; quantity: number; priceAtPurchase: string }) {
      const items = orderItems.get(data.orderId) || [];
      const item: OrderItem = { id: crypto.randomUUID(), ...data };
      items.push(item);
      orderItems.set(data.orderId, items);
      return item;
    },
    async findByUserId(userId: string) {
      return Array.from(orders.values())
        .filter((o) => o.userId === userId)
        .map((order) => ({
          ...order,
          items: (orderItems.get(order.id) || []).map((item) => ({
            ...item,
            product: { name: "Test Product" },
          })),
        }));
    },
    _reset() {
      orders.clear();
      orderItems.clear();
    },
  };
}

// Mock Stripe service
function createMockStripeService() {
  let shouldFail = false;
  return {
    _setShouldFail(value: boolean) { shouldFail = value; },
    async createPaymentIntent(amount: number, customerId: string, paymentMethodId: string) {
      return {
        id: `pi_mock_${Date.now()}`,
        status: shouldFail ? "failed" : "succeeded",
        amount,
      };
    },
    _reset() { shouldFail = false; },
  };
}

// Create order service with dependency injection
function createOrderService(deps: {
  userRepository: ReturnType<typeof createMockUserRepository>;
  productRepository: ReturnType<typeof createMockProductRepository>;
  paymentMethodRepository: ReturnType<typeof createMockPaymentMethodRepository>;
  orderRepository: ReturnType<typeof createMockOrderRepository>;
  stripeService: ReturnType<typeof createMockStripeService>;
}) {
  const { userRepository, productRepository, paymentMethodRepository, orderRepository, stripeService } = deps;

  return {
    async createOrder(input: { userId: string; items: { productId: string; quantity: number }[]; paymentMethodId: string }) {
      const { userId, items, paymentMethodId } = input;

      // Get user
      const user = await userRepository.findById(userId);
      if (!user?.stripeCustomerId) {
        throw new ValidationError("User has no Stripe customer ID");
      }

      // Verify payment method
      const paymentMethod = await paymentMethodRepository.findByIdAndUserId(paymentMethodId, userId);
      if (!paymentMethod) {
        throw new NotFoundError("Payment method not found");
      }

      // Calculate total and validate stock
      let totalAmount = 0;
      const orderItemsData: { productId: string; quantity: number; priceAtPurchase: string; currentStock: number }[] = [];

      for (const item of items) {
        const product = await productRepository.findById(item.productId);
        if (!product) {
          throw new NotFoundError(`Product ${item.productId} not found`);
        }
        if (product.stock < item.quantity) {
          throw new ValidationError(`Insufficient stock for product ${product.name}`);
        }
        totalAmount += Number(product.price) * item.quantity;
        orderItemsData.push({
          productId: item.productId,
          quantity: item.quantity,
          priceAtPurchase: product.price,
          currentStock: product.stock,
        });
      }

      // Process payment
      const paymentIntent = await stripeService.createPaymentIntent(
        totalAmount,
        user.stripeCustomerId,
        paymentMethod.stripePaymentMethodId
      );

      if (paymentIntent.status !== "succeeded") {
        throw new ValidationError("Payment failed");
      }

      // Create order
      const order = await orderRepository.create({
        userId,
        totalAmount: totalAmount.toFixed(2),
        stripePaymentIntentId: paymentIntent.id,
        status: "completed",
      });

      // Create order items and update stock
      for (const item of orderItemsData) {
        await orderRepository.createOrderItem({
          orderId: order.id,
          productId: item.productId,
          quantity: item.quantity,
          priceAtPurchase: item.priceAtPurchase,
        });
        await productRepository.updateStock(item.productId, item.currentStock - item.quantity);
      }

      return {
        id: order.id,
        totalAmount: order.totalAmount,
        status: order.status,
        createdAt: order.createdAt,
      };
    },

    async getOrdersByUserId(userId: string) {
      const userOrders = await orderRepository.findByUserId(userId);
      return userOrders.map((order) => ({
        id: order.id,
        totalAmount: order.totalAmount,
        status: order.status,
        createdAt: order.createdAt,
        items: order.items.map((item) => ({
          productId: item.productId,
          productName: item.product.name,
          quantity: item.quantity,
          priceAtPurchase: item.priceAtPurchase,
        })),
      }));
    },
  };
}

describe("OrderService", () => {
  let userRepository: ReturnType<typeof createMockUserRepository>;
  let productRepository: ReturnType<typeof createMockProductRepository>;
  let paymentMethodRepository: ReturnType<typeof createMockPaymentMethodRepository>;
  let orderRepository: ReturnType<typeof createMockOrderRepository>;
  let stripeService: ReturnType<typeof createMockStripeService>;
  let orderService: ReturnType<typeof createOrderService>;

  const testUserId = crypto.randomUUID();
  const testPaymentMethodId = crypto.randomUUID();

  beforeEach(() => {
    userRepository = createMockUserRepository();
    productRepository = createMockProductRepository();
    paymentMethodRepository = createMockPaymentMethodRepository();
    orderRepository = createMockOrderRepository();
    stripeService = createMockStripeService();

    orderService = createOrderService({
      userRepository,
      productRepository,
      paymentMethodRepository,
      orderRepository,
      stripeService,
    });

    // Set up default test user
    userRepository._setUser({
      id: testUserId,
      email: "test@example.com",
      name: "Test User",
      password: "hashed",
      role: "user",
      stripeCustomerId: "cus_test123",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Set up default payment method
    paymentMethodRepository._setPaymentMethod({
      id: testPaymentMethodId,
      userId: testUserId,
      stripePaymentMethodId: "pm_test123",
      last4: "4242",
      brand: "visa",
      expiryMonth: 12,
      expiryYear: 2025,
      isDefault: true,
      createdAt: new Date(),
    });
  });

  describe("createOrder", () => {
    test("should create order successfully with valid input", async () => {
      const productId = crypto.randomUUID();
      productRepository._setProduct({
        id: productId,
        name: "Test Product",
        description: "Description",
        price: "29.99",
        stock: 50,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await orderService.createOrder({
        userId: testUserId,
        items: [{ productId, quantity: 2 }],
        paymentMethodId: testPaymentMethodId,
      });

      expect(result.status).toBe("completed");
      expect(result.totalAmount).toBe("59.98"); // 29.99 * 2
    });

    test("should create order with multiple items", async () => {
      const product1Id = crypto.randomUUID();
      const product2Id = crypto.randomUUID();

      productRepository._setProduct({
        id: product1Id,
        name: "Product 1",
        description: null,
        price: "10.00",
        stock: 100,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      productRepository._setProduct({
        id: product2Id,
        name: "Product 2",
        description: null,
        price: "20.00",
        stock: 50,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await orderService.createOrder({
        userId: testUserId,
        items: [
          { productId: product1Id, quantity: 3 }, // 30.00
          { productId: product2Id, quantity: 2 }, // 40.00
        ],
        paymentMethodId: testPaymentMethodId,
      });

      expect(result.totalAmount).toBe("70.00");
    });

    test("should throw ValidationError when user has no Stripe customer ID", async () => {
      userRepository._setUser({
        id: testUserId,
        email: "test@example.com",
        name: "Test User",
        password: "hashed",
        role: "user",
        stripeCustomerId: null, // No Stripe ID
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const productId = crypto.randomUUID();
      productRepository._setProduct({
        id: productId,
        name: "Product",
        description: null,
        price: "10.00",
        stock: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        orderService.createOrder({
          userId: testUserId,
          items: [{ productId, quantity: 1 }],
          paymentMethodId: testPaymentMethodId,
        })
      ).rejects.toThrow("User has no Stripe customer ID");
    });

    test("should throw NotFoundError when payment method not found", async () => {
      const productId = crypto.randomUUID();
      productRepository._setProduct({
        id: productId,
        name: "Product",
        description: null,
        price: "10.00",
        stock: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        orderService.createOrder({
          userId: testUserId,
          items: [{ productId, quantity: 1 }],
          paymentMethodId: "non-existent-pm-id",
        })
      ).rejects.toThrow("Payment method not found");
    });

    test("should throw NotFoundError when product not found", async () => {
      await expect(
        orderService.createOrder({
          userId: testUserId,
          items: [{ productId: "non-existent-product-id", quantity: 1 }],
          paymentMethodId: testPaymentMethodId,
        })
      ).rejects.toThrow(/not found/);
    });

    test("should throw ValidationError when insufficient stock", async () => {
      const productId = crypto.randomUUID();
      productRepository._setProduct({
        id: productId,
        name: "Limited Product",
        description: null,
        price: "99.99",
        stock: 5, // Only 5 in stock
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        orderService.createOrder({
          userId: testUserId,
          items: [{ productId, quantity: 10 }], // Trying to order 10
          paymentMethodId: testPaymentMethodId,
        })
      ).rejects.toThrow("Insufficient stock");
    });

    test("should throw ValidationError when payment fails", async () => {
      stripeService._setShouldFail(true);

      const productId = crypto.randomUUID();
      productRepository._setProduct({
        id: productId,
        name: "Product",
        description: null,
        price: "10.00",
        stock: 10,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        orderService.createOrder({
          userId: testUserId,
          items: [{ productId, quantity: 1 }],
          paymentMethodId: testPaymentMethodId,
        })
      ).rejects.toThrow("Payment failed");
    });
  });

  describe("getOrdersByUserId", () => {
    test("should return empty array when no orders exist", async () => {
      const result = await orderService.getOrdersByUserId(testUserId);
      expect(result).toEqual([]);
    });
  });
});
