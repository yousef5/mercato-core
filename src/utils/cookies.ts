import { Response } from "express";
import { tokenConfig } from "./jwt";

const isProduction = process.env.NODE_ENV === "production";

export const cookieOptions = {
  accessToken: {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? ("strict" as const) : ("lax" as const),
    maxAge: tokenConfig.accessTokenExpiresInSeconds * 1000, // 15 minutes
    path: "/",
  },
  refreshToken: {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? ("strict" as const) : ("lax" as const),
    maxAge: tokenConfig.refreshTokenExpiresInDays * 24 * 60 * 60 * 1000, // 7 days
    path: "/api/auth", // Only sent to auth endpoints
  },
};

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string
): void {
  res.cookie("accessToken", accessToken, cookieOptions.accessToken);
  res.cookie("refreshToken", refreshToken, cookieOptions.refreshToken);
}

export function setAccessTokenCookie(res: Response, accessToken: string): void {
  res.cookie("accessToken", accessToken, cookieOptions.accessToken);
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie("accessToken", { path: "/" });
  res.clearCookie("refreshToken", { path: "/api/auth" });
}
