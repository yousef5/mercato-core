import { Request } from "express";

export interface JwtPayload {
  userId: string;
  email: string;
  role: "user" | "admin";
}

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export interface CreateOrderItem {
  productId: string;
  quantity: number;
}
