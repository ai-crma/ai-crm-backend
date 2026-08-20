import { Router } from "express";
import { getCoins, addCoins, getRanking } from "../controllers/coinController";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { wrap } from "../utils/asyncHandler";
import { z } from "zod";

const router = Router();

const addCoinsSchema = z.object({
  studentId: z.string(),
  amount: z.number(),
  reason: z.string().min(1),
  type: z.enum(["earned", "spent", "adjustment"]).optional(),
  createdBy: z.string().optional(),
});

router.get("/", authenticate, wrap(getCoins));
router.post("/", authenticate, validate(addCoinsSchema), wrap(addCoins));
router.get("/ranking", authenticate, wrap(getRanking));

export default router;
