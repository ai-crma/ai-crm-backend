import { Router } from "express";
import { login, register, getMe } from "../controllers/authController";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { authLimiter } from "../middleware/rateLimit";
import { wrap } from "../utils/asyncHandler";
import { z } from "zod";

const router = Router();

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const registerSchema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["admin", "viewer"]).optional(),
});

router.post("/login", authLimiter, validate(loginSchema), wrap(login));
router.post("/register", authLimiter, validate(registerSchema), wrap(register));
router.get("/me", authenticate, wrap(getMe));

export default router;
