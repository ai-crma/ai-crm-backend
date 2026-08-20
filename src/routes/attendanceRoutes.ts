import { Router } from "express";
import { getAttendance, markAttendance, getAttendanceReport } from "../controllers/attendanceController";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { wrap } from "../utils/asyncHandler";
import { z } from "zod";

const router = Router();

const markSchema = z.object({
  studentId: z.string(),
  date: z.string(),
  status: z.enum(["present", "absent", "late", "excused"]),
  lessonId: z.string().optional(),
  markedBy: z.string().optional(),
  note: z.string().optional(),
});

router.get("/", authenticate, wrap(getAttendance));
router.post("/", authenticate, validate(markSchema), wrap(markAttendance));
router.get("/report", authenticate, wrap(getAttendanceReport));

export default router;
