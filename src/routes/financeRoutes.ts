import { Router } from "express";
import { getFinance, addFinanceTransaction, getFinanceReport } from "../controllers/financeController";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { wrap } from "../utils/asyncHandler";
import { z } from "zod";

const router = Router();

const transactionSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.number().min(0),
  category: z.string().min(1),
  description: z.string().min(1),
  createdBy: z.string().optional(),
  date: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

router.get("/", authenticate, wrap(getFinance));
router.post("/", authenticate, validate(transactionSchema), wrap(addFinanceTransaction));
router.get("/report", authenticate, wrap(getFinanceReport));

export default router;
