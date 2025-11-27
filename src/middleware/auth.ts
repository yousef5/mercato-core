import { Response, NextFunction } from "express";
import { AuthRequest, JwtPayload } from "../types";
import { verifyAccessToken } from "../utils/jwt";
import { UnauthorizedError, ForbiddenError } from "../utils/errors";

export function authenticate(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): void {
  // Try to get token from cookie first, then from Authorization header
  let token: string | undefined;

  // Check cookie first (secure HTTP-only cookie)
  if (req.cookies?.accessToken) {
    token = req.cookies.accessToken;
  }
  // Fallback to Authorization header
  else if (req.headers.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    throw new UnauthorizedError("No token provided");
  }

  try {
    const decoded = verifyAccessToken(token);
    req.user = decoded;
    next();
  } catch {
    throw new UnauthorizedError("Invalid or expired token");
  }
}

export function authorize(...roles: JwtPayload["role"][]) {
  return (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError("Not authenticated");
    }

    if (!roles.includes(req.user.role)) {
      throw new ForbiddenError("Insufficient permissions");
    }

    next();
  };
}
