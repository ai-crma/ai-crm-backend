import { Router } from "express";
import { getStudents, getStudentById, createStudent, updateStudent, deleteStudent } from "../controllers/studentController";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { wrap } from "../utils/asyncHandler";
import { z } from "zod";

const router = Router();

const studentSchema = z.object({
  name: z.string().min(1),
  telegramUserId: z.number(),
  username: z.string().optional(),
  groupId: z.string().min(1),
  coins: z.number().optional(),
  status: z.enum(["active", "inactive", "graduated"]).optional(),
});

const updateStudentSchema = studentSchema.partial();

router.get("/", authenticate, wrap(getStudents));
router.get("/:id", authenticate, wrap(getStudentById));
router.post("/", authenticate, validate(studentSchema), wrap(createStudent));
router.patch("/:id", authenticate, validate(updateStudentSchema), wrap(updateStudent));
router.delete("/:id", authenticate, wrap(deleteStudent));

export default router;
