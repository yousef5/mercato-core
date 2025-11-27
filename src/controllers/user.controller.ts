import { Response } from "express";
import { AuthRequest } from "../types";
import { addPaymentMethodDto, createOrderDto } from "../dto";
import { paymentMethodService, orderService } from "../services";

export async function addPaymentMethod(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const { paymentMethodId } = addPaymentMethodDto.parse(req.body);
  const userId = req.user!.userId;

  const paymentMethod = await paymentMethodService.addPaymentMethod({
    userId,
    paymentMethodId,
  });

  res.status(201).json({
    status: "success",
    data: { paymentMethod },
  });
}

export async function deletePaymentMethod(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const { id } = req.params;
  const userId = req.user!.userId;

  await paymentMethodService.deletePaymentMethod(userId, id);

  res.json({
    status: "success",
    message: "Payment method deleted",
  });
}

export async function listPaymentMethods(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const userId = req.user!.userId;

  const paymentMethods = await paymentMethodService.listPaymentMethods(userId);

  res.json({
    status: "success",
    data: { paymentMethods },
  });
}

export async function createOrder(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const { items, paymentMethodId } = createOrderDto.parse(req.body);
  const userId = req.user!.userId;

  const order = await orderService.createOrder({
    userId,
    items,
    paymentMethodId,
  });

  res.status(201).json({
    status: "success",
    data: { order },
  });
}

export async function getOrders(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const userId = req.user!.userId;

  const orders = await orderService.getOrdersByUserId(userId);

  res.json({
    status: "success",
    data: { orders },
  });
}
