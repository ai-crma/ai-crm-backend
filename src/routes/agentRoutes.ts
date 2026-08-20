import { Router } from "express";
import {
  getAgents,
  getAgentById,
  getAgentTasks,
  getTasks,
  getTaskById,
  createTask,
  updateTask,
} from "../controllers/agentController";
import { authenticate } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { processMessage } from "../agents";
import { wrap } from "../utils/asyncHandler";
import { z } from "zod";

const router = Router();

const taskSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  assignedAgent: z.string().min(1),
  createdBy: z.string().optional(),
  parentTaskId: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  input: z.record(z.unknown()).optional(),
  autoExecute: z.boolean().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  status: z.enum(["pending", "running", "completed", "failed", "cancelled"]).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  result: z.record(z.unknown()).optional(),
  error: z.string().optional(),
});

router.get("/agents", authenticate, wrap(getAgents));
router.get("/agents/:id", authenticate, wrap(getAgentById));
router.get("/agents/:id/tasks", authenticate, wrap(getAgentTasks));

router.get("/tasks", authenticate, wrap(getTasks));
router.get("/tasks/:id", authenticate, wrap(getTaskById));
router.post("/tasks", authenticate, validate(taskSchema), wrap(createTask));
router.patch("/tasks/:id", authenticate, validate(updateTaskSchema), wrap(updateTask));

// Agent conversational messaging - accepts username-based auth
router.post("/agents/message", wrap(async (req, res) => {
  const { message, agentId, username } = req.body as { message?: string; agentId?: string; username?: string };
  if (!message) {
    res.status(400).json({ error: "message is required" });
    return;
  }

  const senderName = username || "Anonymous";
  const mentions = agentId ? [agentId] : [];
  const responses = await processMessage(mentions, message, 0, senderName);
  res.json({ responses });
}));

export default router;
