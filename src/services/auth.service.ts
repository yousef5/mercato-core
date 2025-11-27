import bcrypt from "bcryptjs";
import { userRepository, refreshTokenRepository } from "../repositories";
import {
  generateAccessToken,
  generateRefreshToken,
  getRefreshTokenExpiryDate,
  tokenConfig,
} from "../utils/jwt";
import { ConflictError, UnauthorizedError } from "../utils/errors";
import { stripeService } from "./stripe.service";
import {
  SignupDto,
  LoginDto,
  AuthResponseDto,
  RefreshResponseDto,
  TokensResponseDto,
} from "../dto";

async function generateTokens(user: {
  id: string;
  email: string;
  role: "user" | "admin";
}): Promise<TokensResponseDto> {
  // Generate access token
  const accessToken = generateAccessToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  // Generate refresh token
  const refreshToken = generateRefreshToken();
  const expiresAt = getRefreshTokenExpiryDate();

  // Save refresh token to database
  await refreshTokenRepository.create({
    userId: user.id,
    token: refreshToken,
    expiresAt,
  });

  return {
    accessToken,
    refreshToken,
    expiresIn: tokenConfig.accessTokenExpiresInSeconds,
  };
}

export const authService = {
  async signup(input: SignupDto): Promise<AuthResponseDto> {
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

  async login(input: LoginDto): Promise<AuthResponseDto> {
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

  async refresh(refreshToken: string): Promise<RefreshResponseDto> {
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
      expiresIn: tokenConfig.accessTokenExpiresInSeconds,
    };
  },

  async logout(refreshToken: string): Promise<void> {
    // Revoke the refresh token
    await refreshTokenRepository.revokeByToken(refreshToken);
  },

  async logoutAll(userId: string): Promise<void> {
    // Revoke all refresh tokens for the user
    await refreshTokenRepository.revokeAllByUserId(userId);
  },
};
