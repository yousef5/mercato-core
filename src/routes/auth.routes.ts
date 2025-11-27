import { Router } from "express";
import {
  signup,
  login,
  refresh,
  logout,
  logoutAll,
  me,
} from "../controllers/auth.controller";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/auth";
import { signupDto, loginDto } from "../dto";

const router = Router();

// Public routes
router.post("/signup", validate(signupDto), signup);
router.post("/login", validate(loginDto), login);
router.post("/refresh", refresh);
router.post("/logout", logout);

// Protected routes
router.post("/logout-all", authenticate, logoutAll);
router.get("/me", authenticate, me);

export default router;
