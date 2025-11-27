import { Request, Response } from "express";
import { signupDto, loginDto } from "../dto";
import { authService } from "../services";
import { AuthRequest } from "../types";
import {
  setAuthCookies,
  setAccessTokenCookie,
  clearAuthCookies,
} from "../utils/cookies";
import { UnauthorizedError } from "../utils/errors";

export async function signup(req: Request, res: Response): Promise<void> {
  const input = signupDto.parse(req.body);
  const result = await authService.signup(input);

  // Set secure HTTP-only cookies
  setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);

  res.status(201).json({
    status: "success",
    data: {
      user: result.user,
      expiresIn: result.tokens.expiresIn,
    },
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = loginDto.parse(req.body);
  const result = await authService.login(input);

  // Set secure HTTP-only cookies
  setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);

  res.json({
    status: "success",
    data: {
      user: result.user,
      expiresIn: result.tokens.expiresIn,
    },
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  // Get refresh token from cookie or body
  const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

  if (!refreshToken) {
    throw new UnauthorizedError("No refresh token provided");
  }

  const result = await authService.refresh(refreshToken);

  // Set new access token cookie
  setAccessTokenCookie(res, result.accessToken);

  res.json({
    status: "success",
    data: {
      expiresIn: result.expiresIn,
    },
  });
}

export async function logout(req: Request, res: Response): Promise<void> {
  // Get refresh token from cookie or body
  const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

  if (refreshToken) {
    await authService.logout(refreshToken);
  }

  // Clear cookies
  clearAuthCookies(res);

  res.json({
    status: "success",
    message: "Logged out successfully",
  });
}

export async function logoutAll(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const userId = req.user!.userId;

  await authService.logoutAll(userId);

  // Clear cookies
  clearAuthCookies(res);

  res.json({
    status: "success",
    message: "Logged out from all devices",
  });
}

export async function me(req: AuthRequest, res: Response): Promise<void> {
  res.json({
    status: "success",
    data: {
      user: req.user,
    },
  });
}
