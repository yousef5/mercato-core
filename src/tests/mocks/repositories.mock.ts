import { mock } from "bun:test";

// Type definitions for repository results
interface UserResult {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  password: string;
  stripeCustomerId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ProductResult {
  id: string;
  name: string;
  description: string | null;
  price: string;
  stock: number;
  createdAt: Date;
  updatedAt: Date;
}

interface RefreshTokenResult {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  createdAt: Date;
  revokedAt: Date | null;
}

// Mock user repository
export function createMockUserRepository() {
  const users = new Map<string, UserResult>();
  const emailIndex = new Map<string, string>();

  return {
    _store: users,
    _setUser(user: UserResult) {
      users.set(user.id, user);
      emailIndex.set(user.email, user.id);
    },
    findByEmail: mock(async (email: string) => {
      const id = emailIndex.get(email);
      return id ? users.get(id) : undefined;
    }),
    findById: mock(async (id: string) => {
      return users.get(id);
    }),
    create: mock(async (data: { email: string; password: string; name: string; stripeCustomerId: string }) => {
      const id = crypto.randomUUID();
      const user: UserResult = {
        id,
        email: data.email,
        name: data.name,
        password: data.password,
        role: "user",
        stripeCustomerId: data.stripeCustomerId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      users.set(id, user);
      emailIndex.set(data.email, id);
      return { id, email: user.email, name: user.name, role: user.role };
    }),
    updateStripeCustomerId: mock(async (userId: string, stripeCustomerId: string) => {
      const user = users.get(userId);
      if (user) {
        user.stripeCustomerId = stripeCustomerId;
        user.updatedAt = new Date();
      }
    }),
    _reset() {
      users.clear();
      emailIndex.clear();
    },
  };
}

// Mock product repository
export function createMockProductRepository() {
  const products = new Map<string, ProductResult>();

  return {
    _store: products,
    _setProduct(product: ProductResult) {
      products.set(product.id, product);
    },
    findAll: mock(async () => {
      return Array.from(products.values()).sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      );
    }),
    findById: mock(async (id: string) => {
      return products.get(id);
    }),
    findByIds: mock(async (ids: string[]) => {
      return ids.map((id) => products.get(id)).filter(Boolean) as ProductResult[];
    }),
    create: mock(async (data: { name: string; description?: string | null; price: string; stock: number }) => {
      const id = crypto.randomUUID();
      const product: ProductResult = {
        id,
        name: data.name,
        description: data.description || null,
        price: data.price,
        stock: data.stock,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      products.set(id, product);
      return product;
    }),
    update: mock(async (id: string, data: Partial<ProductResult>) => {
      const product = products.get(id);
      if (!product) throw new Error("Product not found");
      Object.assign(product, data, { updatedAt: new Date() });
      return product;
    }),
    updateStock: mock(async (id: string, newStock: number) => {
      const product = products.get(id);
      if (product) {
        product.stock = newStock;
        product.updatedAt = new Date();
      }
    }),
    delete: mock(async (id: string) => {
      products.delete(id);
    }),
    _reset() {
      products.clear();
    },
  };
}

// Mock refresh token repository
export function createMockRefreshTokenRepository() {
  const tokens = new Map<string, RefreshTokenResult>();
  const tokenIndex = new Map<string, string>();

  return {
    _store: tokens,
    create: mock(async (data: { userId: string; token: string; expiresAt: Date }) => {
      const id = crypto.randomUUID();
      const tokenRecord: RefreshTokenResult = {
        id,
        userId: data.userId,
        token: data.token,
        expiresAt: data.expiresAt,
        createdAt: new Date(),
        revokedAt: null,
      };
      tokens.set(id, tokenRecord);
      tokenIndex.set(data.token, id);
      return tokenRecord;
    }),
    findValidByToken: mock(async (token: string) => {
      const id = tokenIndex.get(token);
      if (!id) return undefined;
      const tokenRecord = tokens.get(id);
      if (!tokenRecord) return undefined;
      if (tokenRecord.revokedAt) return undefined;
      if (tokenRecord.expiresAt < new Date()) return undefined;
      return tokenRecord;
    }),
    revokeByToken: mock(async (token: string) => {
      const id = tokenIndex.get(token);
      if (id) {
        const tokenRecord = tokens.get(id);
        if (tokenRecord) {
          tokenRecord.revokedAt = new Date();
        }
      }
    }),
    revokeAllByUserId: mock(async (userId: string) => {
      for (const tokenRecord of tokens.values()) {
        if (tokenRecord.userId === userId && !tokenRecord.revokedAt) {
          tokenRecord.revokedAt = new Date();
        }
      }
    }),
    _reset() {
      tokens.clear();
      tokenIndex.clear();
    },
  };
}

// Mock payment method repository
export function createMockPaymentMethodRepository() {
  const paymentMethods = new Map<string, {
    id: string;
    userId: string;
    stripePaymentMethodId: string;
    last4: string;
    brand: string;
    expiryMonth: number;
    expiryYear: number;
    isDefault: boolean;
    createdAt: Date;
  }>();

  return {
    _store: paymentMethods,
    _setPaymentMethod(pm: {
      id: string;
      userId: string;
      stripePaymentMethodId: string;
      last4: string;
      brand: string;
      expiryMonth: number;
      expiryYear: number;
      isDefault: boolean;
      createdAt: Date;
    }) {
      paymentMethods.set(pm.id, pm);
    },
    findByUserId: mock(async (userId: string) => {
      return Array.from(paymentMethods.values()).filter((pm) => pm.userId === userId);
    }),
    findByIdAndUserId: mock(async (id: string, userId: string) => {
      const pm = paymentMethods.get(id);
      return pm && pm.userId === userId ? pm : undefined;
    }),
    create: mock(async (data: {
      userId: string;
      stripePaymentMethodId: string;
      last4: string;
      brand: string;
      expiryMonth: number;
      expiryYear: number;
      isDefault: boolean;
    }) => {
      const id = crypto.randomUUID();
      const pm = { id, ...data, createdAt: new Date() };
      paymentMethods.set(id, pm);
      return pm;
    }),
    delete: mock(async (id: string) => {
      paymentMethods.delete(id);
    }),
    setDefault: mock(async (id: string, userId: string) => {
      for (const pm of paymentMethods.values()) {
        if (pm.userId === userId) {
          pm.isDefault = pm.id === id;
        }
      }
    }),
    _reset() {
      paymentMethods.clear();
    },
  };
}

// Mock order repository
export function createMockOrderRepository() {
  const orders = new Map<string, {
    id: string;
    userId: string;
    totalAmount: string;
    status: string;
    stripePaymentIntentId: string;
    createdAt: Date;
    updatedAt: Date;
  }>();
  const orderItems = new Map<string, {
    id: string;
    orderId: string;
    productId: string;
    quantity: number;
    priceAtPurchase: string;
  }[]>();

  return {
    _store: orders,
    _items: orderItems,
    create: mock(async (data: {
      userId: string;
      totalAmount: string;
      stripePaymentIntentId: string;
      status: string;
    }) => {
      const id = crypto.randomUUID();
      const order = {
        id,
        userId: data.userId,
        totalAmount: data.totalAmount,
        status: data.status,
        stripePaymentIntentId: data.stripePaymentIntentId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      orders.set(id, order);
      orderItems.set(id, []);
      return order;
    }),
    createOrderItem: mock(async (data: {
      orderId: string;
      productId: string;
      quantity: number;
      priceAtPurchase: string;
    }) => {
      const items = orderItems.get(data.orderId) || [];
      const item = { id: crypto.randomUUID(), ...data };
      items.push(item);
      orderItems.set(data.orderId, items);
      return item;
    }),
    findByUserId: mock(async (userId: string) => {
      return Array.from(orders.values())
        .filter((o) => o.userId === userId)
        .map((order) => ({
          ...order,
          items: (orderItems.get(order.id) || []).map((item) => ({
            ...item,
            product: { name: "Test Product" },
          })),
        }));
    }),
    _reset() {
      orders.clear();
      orderItems.clear();
    },
  };
}
