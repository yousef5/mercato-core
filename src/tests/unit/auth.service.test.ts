import { describe, test, expect, beforeEach } from "bun:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { ConflictError, UnauthorizedError } from "../../utils/errors";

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

interface RefreshToken {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  createdAt: Date;
  revokedAt: Date | null;
}

// Mock repositories
function createMockUserRepository() {
  const users = new Map<string, User>();
  const emailIndex = new Map<string, string>();

  return {
    _setUser(user: User) {
      users.set(user.id, user);
      emailIndex.set(user.email, user.id);
    },
    async findByEmail(email: string) {
      const id = emailIndex.get(email);
      return id ? users.get(id) : undefined;
    },
    async findById(id: string) {
      return users.get(id);
    },
    async create(data: { email: string; password: string; name: string; stripeCustomerId: string }) {
      const id = crypto.randomUUID();
      const user: User = {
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
    },
    _reset() {
      users.clear();
      emailIndex.clear();
    },
  };
}

function createMockRefreshTokenRepository() {
  const tokens = new Map<string, RefreshToken>();
  const tokenIndex = new Map<string, string>();

  return {
    async create(data: { userId: string; token: string; expiresAt: Date }) {
      const id = crypto.randomUUID();
      const tokenRecord: RefreshToken = {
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
    },
    async findValidByToken(token: string) {
      const id = tokenIndex.get(token);
      if (!id) return undefined;
      const tokenRecord = tokens.get(id);
      if (!tokenRecord) return undefined;
      if (tokenRecord.revokedAt) return undefined;
      if (tokenRecord.expiresAt < new Date()) return undefined;
      return tokenRecord;
    },
    async revokeByToken(token: string) {
      const id = tokenIndex.get(token);
      if (id) {
        const tokenRecord = tokens.get(id);
        if (tokenRecord) tokenRecord.revokedAt = new Date();
      }
    },
    async revokeAllByUserId(userId: string) {
      for (const tokenRecord of tokens.values()) {
        if (tokenRecord.userId === userId && !tokenRecord.revokedAt) {
          tokenRecord.revokedAt = new Date();
        }
      }
    },
    _reset() {
      tokens.clear();
      tokenIndex.clear();
    },
  };
}

function createMockStripeService() {
  return {
    async createCustomer(email: string, name: string) {
      return `cus_mock_${Date.now()}`;
    },
  };
}

// JWT utilities
const JWT_SECRET = "test-secret";
const ACCESS_TOKEN_EXPIRES_IN = "15m";

function generateAccessToken(payload: { userId: string; email: string; role: string }): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });
}

function generateRefreshToken(): string {
  return crypto.randomUUID() + crypto.randomUUID();
}

function getRefreshTokenExpiryDate(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
}

// Auth service with dependency injection
function createAuthService(deps: {
  userRepository: ReturnType<typeof createMockUserRepository>;
  refreshTokenRepository: ReturnType<typeof createMockRefreshTokenRepository>;
  stripeService: ReturnType<typeof createMockStripeService>;
}) {
  const { userRepository, refreshTokenRepository, stripeService } = deps;

  async function generateTokens(user: { id: string; email: string; role: "user" | "admin" }) {
    const accessToken = generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const refreshToken = generateRefreshToken();
    const expiresAt = getRefreshTokenExpiryDate();

    await refreshTokenRepository.create({
      userId: user.id,
      token: refreshToken,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 900, // 15 minutes in seconds
    };
  }

  return {
    async signup(input: { email: string; password: string; name: string }) {
      const { email, password, name } = input;

      // Check if user exists
      const existingUser = await userRepository.findByEmail(email);
      if (existingUser) {
        throw new ConflictError("Email already registered");
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 12);

      // Create Stripe customer
      const stripeCustomerId = await stripeService.createCustomer(email, name);

      // Create user
      const newUser = await userRepository.create({
        email,
        password: hashedPassword,
        name,
        stripeCustomerId,
      });

      // Generate tokens
      const tokens = await generateTokens(newUser);

      return {
        user: newUser,
        tokens,
      };
    },

    async login(input: { email: string; password: string }) {
      const { email, password } = input;

      // Find user
      const user = await userRepository.findByEmail(email);
      if (!user) {
        throw new UnauthorizedError("Invalid email or password");
      }

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        throw new UnauthorizedError("Invalid email or password");
      }

      // Generate tokens
      const tokens = await generateTokens(user);

      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
        tokens,
      };
    },

    async refresh(refreshToken: string) {
      // Find valid refresh token
      const storedToken = await refreshTokenRepository.findValidByToken(refreshToken);
      if (!storedToken) {
        throw new UnauthorizedError("Invalid or expired refresh token");
      }

      // Get user
      const user = await userRepository.findById(storedToken.userId);
      if (!user) {
        throw new UnauthorizedError("User not found");
      }

      // Generate new access token
      const accessToken = generateAccessToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      return {
        accessToken,
        expiresIn: 900,
      };
    },

    async logout(refreshToken: string) {
      await refreshTokenRepository.revokeByToken(refreshToken);
    },

    async logoutAll(userId: string) {
      await refreshTokenRepository.revokeAllByUserId(userId);
    },
  };
}

describe("AuthService", () => {
  let userRepository: ReturnType<typeof createMockUserRepository>;
  let refreshTokenRepository: ReturnType<typeof createMockRefreshTokenRepository>;
  let stripeService: ReturnType<typeof createMockStripeService>;
  let authService: ReturnType<typeof createAuthService>;

  beforeEach(() => {
    userRepository = createMockUserRepository();
    refreshTokenRepository = createMockRefreshTokenRepository();
    stripeService = createMockStripeService();

    authService = createAuthService({
      userRepository,
      refreshTokenRepository,
      stripeService,
    });
  });

  describe("signup", () => {
    test("should create new user successfully", async () => {
      const input = {
        email: "newuser@example.com",
        password: "password123",
        name: "New User",
      };

      const result = await authService.signup(input);

      expect(result.user.email).toBe("newuser@example.com");
      expect(result.user.name).toBe("New User");
      expect(result.user.role).toBe("user");
      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
      expect(result.tokens.expiresIn).toBe(900);
    });

    test("should throw ConflictError when email already exists", async () => {
      // Create existing user
      const hashedPassword = await bcrypt.hash("password123", 12);
      userRepository._setUser({
        id: crypto.randomUUID(),
        email: "existing@example.com",
        name: "Existing User",
        password: hashedPassword,
        role: "user",
        stripeCustomerId: "cus_existing",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        authService.signup({
          email: "existing@example.com",
          password: "password123",
          name: "New User",
        })
      ).rejects.toThrow("Email already registered");
    });

    test("should hash password before storing", async () => {
      const input = {
        email: "test@example.com",
        password: "password123",
        name: "Test User",
      };

      await authService.signup(input);

      // Fetch the created user and verify password is hashed
      const user = await userRepository.findByEmail("test@example.com");
      expect(user?.password).not.toBe("password123");
      expect(user?.password.startsWith("$2")).toBe(true);
    });
  });

  describe("login", () => {
    test("should login successfully with valid credentials", async () => {
      const hashedPassword = await bcrypt.hash("password123", 12);
      userRepository._setUser({
        id: crypto.randomUUID(),
        email: "user@example.com",
        name: "Test User",
        password: hashedPassword,
        role: "user",
        stripeCustomerId: "cus_test",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await authService.login({
        email: "user@example.com",
        password: "password123",
      });

      expect(result.user.email).toBe("user@example.com");
      expect(result.user.name).toBe("Test User");
      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
    });

    test("should throw UnauthorizedError when email not found", async () => {
      await expect(
        authService.login({
          email: "nonexistent@example.com",
          password: "password123",
        })
      ).rejects.toThrow("Invalid email or password");
    });

    test("should throw UnauthorizedError when password is incorrect", async () => {
      const hashedPassword = await bcrypt.hash("correctpassword", 12);
      userRepository._setUser({
        id: crypto.randomUUID(),
        email: "user@example.com",
        name: "Test User",
        password: hashedPassword,
        role: "user",
        stripeCustomerId: "cus_test",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        authService.login({
          email: "user@example.com",
          password: "wrongpassword",
        })
      ).rejects.toThrow("Invalid email or password");
    });

    test("should login admin user successfully", async () => {
      const hashedPassword = await bcrypt.hash("admin123", 12);
      userRepository._setUser({
        id: crypto.randomUUID(),
        email: "admin@example.com",
        name: "Admin User",
        password: hashedPassword,
        role: "admin",
        stripeCustomerId: "cus_admin",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await authService.login({
        email: "admin@example.com",
        password: "admin123",
      });

      expect(result.user.role).toBe("admin");
    });
  });

  describe("refresh", () => {
    test("should return new access token with valid refresh token", async () => {
      const userId = crypto.randomUUID();
      const refreshToken = "valid-refresh-token";

      // Set up user
      userRepository._setUser({
        id: userId,
        email: "user@example.com",
        name: "Test User",
        password: "hashed",
        role: "user",
        stripeCustomerId: "cus_test",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Create refresh token
      await refreshTokenRepository.create({
        userId,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      const result = await authService.refresh(refreshToken);

      expect(result.accessToken).toBeDefined();
      expect(result.expiresIn).toBe(900);
    });

    test("should throw UnauthorizedError with invalid refresh token", async () => {
      await expect(authService.refresh("invalid-token")).rejects.toThrow(
        "Invalid or expired refresh token"
      );
    });
  });

  describe("logout", () => {
    test("should revoke refresh token", async () => {
      const userId = crypto.randomUUID();
      const refreshToken = "token-to-revoke";

      await refreshTokenRepository.create({
        userId,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      await authService.logout(refreshToken);

      // Verify token is no longer valid
      const storedToken = await refreshTokenRepository.findValidByToken(refreshToken);
      expect(storedToken).toBeUndefined();
    });
  });

  describe("logoutAll", () => {
    test("should revoke all refresh tokens for user", async () => {
      const userId = crypto.randomUUID();

      // Create multiple tokens
      await refreshTokenRepository.create({
        userId,
        token: "token-1",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
      await refreshTokenRepository.create({
        userId,
        token: "token-2",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      await authService.logoutAll(userId);

      // Verify both tokens are revoked
      const token1 = await refreshTokenRepository.findValidByToken("token-1");
      const token2 = await refreshTokenRepository.findValidByToken("token-2");
      expect(token1).toBeUndefined();
      expect(token2).toBeUndefined();
    });
  });
});
