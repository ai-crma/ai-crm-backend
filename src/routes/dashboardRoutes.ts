import { Router } from "express";
import {
  getOverview,
  getDashboardStudents,
  getDashboardAttendance,
  getDashboardRating,
  getDashboardFinance,
  getDashboardTasks,
  getDashboardAgents,
  getDashboardActivity,
} from "../controllers/dashboardController";
import { authenticate } from "../middleware/auth";
import { wrap } from "../utils/asyncHandler";

const router = Router();

router.use(authenticate);

router.get("/overview", wrap(getOverview));
router.get("/students", wrap(getDashboardStudents));
router.get("/attendance", wrap(getDashboardAttendance));
router.get("/rating", wrap(getDashboardRating));
router.get("/finance", wrap(getDashboardFinance));
router.get("/tasks", wrap(getDashboardTasks));
router.get("/agents", wrap(getDashboardAgents));
router.get("/activity", wrap(getDashboardActivity));

export default router;
