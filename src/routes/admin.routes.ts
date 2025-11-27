import { Router } from "express";
import {
  createProduct,
  updateProduct,
  deleteProduct,
  getSalesReport,
} from "../controllers/admin.controller";
import { authenticate, authorize } from "../middleware/auth";
import { validate, validateQuery } from "../middleware/validate";
import { createProductDto, updateProductDto, salesReportQueryDto } from "../dto";

const router = Router();

// All routes require admin role
router.use(authenticate, authorize("admin"));

// Product management
router.post("/products", validate(createProductDto), createProduct);
router.put("/products/:id", validate(updateProductDto), updateProduct);
router.delete("/products/:id", deleteProduct);

// Sales report
router.get("/sales", validateQuery(salesReportQueryDto), getSalesReport);

export default router;
