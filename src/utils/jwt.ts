import jwt from "jsonwebtoken";
import crypto from "crypto";
import { JwtPayload } from "../types";

const JWT_SECRET = process.env.JWT_SECRET || "fallback-secret";
const ACCESS_TOKEN_EXPIRES_IN = "15m"; // 15 minutes
const ACCESS_TOKEN_EXPIRES_IN_SECONDS = 15 * 60;
const REFRESH_TOKEN_EXPIRES_IN_DAYS = 7;

export function generateAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRES_IN,
  } as jwt.SignOptions);
}

export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(64).toString("hex");
}

export function getRefreshTokenExpiryDate(): Date {
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + REFRESH_TOKEN_EXPIRES_IN_DAYS);
  return expiryDate;
}

export const tokenConfig = {
  accessTokenExpiresInSeconds: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
  refreshTokenExpiresInDays: REFRESH_TOKEN_EXPIRES_IN_DAYS,
};
