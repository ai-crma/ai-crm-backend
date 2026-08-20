import { Router } from "express";
import authRoutes from "./authRoutes";
import dashboardRoutes from "./dashboardRoutes";
import studentRoutes from "./studentRoutes";
import attendanceRoutes from "./attendanceRoutes";
import coinRoutes from "./coinRoutes";
import financeRoutes from "./financeRoutes";
import agentRoutes from "./agentRoutes";
import documentRoutes from "./documentRoutes";
import { apiLimiter } from "../middleware/rateLimit";
import { errorHandler, notFoundHandler } from "../middleware/errorHandler";

const router = Router();

router.use("/api", apiLimiter);

router.use("/api/auth", authRoutes);
router.use("/api/dashboard", dashboardRoutes);
router.use("/api/students", studentRoutes);
router.use("/api/attendance", attendanceRoutes);
router.use("/api/coins", coinRoutes);
router.use("/api/finance", financeRoutes);
router.use("/api", agentRoutes);
router.use("/api/documents", documentRoutes);

router.use(notFoundHandler);
router.use(errorHandler);

export default router;
