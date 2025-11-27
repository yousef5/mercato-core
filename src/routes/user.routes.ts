import { Router } from "express";
import {
  addPaymentMethod,
  deletePaymentMethod,
  listPaymentMethods,
  getOrders,
} from "../controllers/user.controller";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { addPaymentMethodDto } from "../dto";

const router = Router();

// All routes require authentication
router.use(authenticate);

// Payment methods
router.get("/me/payment-methods", listPaymentMethods);
router.post("/me/payment-methods", validate(addPaymentMethodDto), addPaymentMethod);
router.delete("/me/payment-methods/:id", deletePaymentMethod);

// Orders
router.get("/me/orders", getOrders);

export default router;
