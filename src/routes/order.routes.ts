import { Router } from "express";
import { createOrder } from "../controllers/user.controller";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { createOrderDto } from "../dto";

const router = Router();

router.post("/", authenticate, validate(createOrderDto), createOrder);

export default router;
