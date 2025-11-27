import { z } from "zod";

// Request DTOs
export const signupDto = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(2, "Name must be at least 2 characters"),
});

export const loginDto = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(1, "Password is required"),
});

export const refreshTokenDto = z.object({
  refreshToken: z.string().optional(), // Optional because it can come from cookie
});

// Types
export type SignupDto = z.infer<typeof signupDto>;
export type LoginDto = z.infer<typeof loginDto>;
export type RefreshTokenDto = z.infer<typeof refreshTokenDto>;

// Response DTOs
export interface UserResponseDto {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
}

export interface TokensResponseDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: number; // seconds
}

export interface AuthResponseDto {
  user: UserResponseDto;
  tokens: TokensResponseDto;
}

export interface RefreshResponseDto {
  accessToken: string;
  expiresIn: number;
}
