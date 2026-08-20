import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth";
import { Task } from "../models/Task";
import { getAgent, getAllAgents, dispatchTask } from "../agents";
import { NotFoundError } from "../utils/errors";
import { parsePagination, buildSortObject, buildPaginationMeta } from "../utils/pagination";

export async function getAgents(_req: AuthRequest, res: Response): Promise<void> {
  const agents = getAllAgents().map((a) => ({
    id: a.id,
    name: a.name,
    role: a.role,
    displayName: a.displayName,
  }));
  res.json({ agents });
}

export async function getAgentById(req: AuthRequest, res: Response): Promise<void> {
  const agent = getAgent(req.params.id as string);
  if (!agent) throw new NotFoundError("Agent");
  res.json({
    agent: {
      id: agent.id,
      name: agent.name,
      role: agent.role,
      displayName: agent.displayName,
    },
  });
}

export async function getAgentTasks(req: AuthRequest, res: Response): Promise<void> {
  const { page, limit, sort, order } = parsePagination(req.query as Record<string, unknown>);
  const skip = (page - 1) * limit;
  const sortObj = buildSortObject(sort, order);

  const filter = { assignedAgent: req.params.id };
  const [tasks, total] = await Promise.all([
    Task.find(filter).sort(sortObj).skip(skip).limit(limit),
    Task.countDocuments(filter),
  ]);

  res.json({
    tasks,
    pagination: buildPaginationMeta(total, page, limit),
  });
}

export async function getTasks(req: Request, res: Response): Promise<void> {
  const { page, limit, sort, order } = parsePagination(req.query as Record<string, unknown>);
  const skip = (page - 1) * limit;
  const sortObj = buildSortObject(sort, order);

  const filter: Record<string, unknown> = {};
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.assignedAgent) filter.assignedAgent = String(req.query.assignedAgent);

  const [tasks, total] = await Promise.all([
    Task.find(filter).sort(sortObj).skip(skip).limit(limit),
    Task.countDocuments(filter),
  ]);

  res.json({
    tasks,
    pagination: buildPaginationMeta(total, page, limit),
  });
}

export async function getTaskById(req: Request, res: Response): Promise<void> {
  const task = await Task.findById(req.params.id);
  if (!task) throw new NotFoundError("Task");
  res.json({ task });
}

export async function createTask(req: Request, res: Response): Promise<void> {
  const task = await Task.create(req.body);

  if (req.body.autoExecute) {
    const result = await dispatchTask(task);
    const updatedTask = await Task.findById(task._id);
    res.status(201).json({ task: updatedTask, executionResult: result });
  } else {
    res.status(201).json({ task });
  }
}

export async function updateTask(req: Request, res: Response): Promise<void> {
  const task = await Task.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!task) throw new NotFoundError("Task");
  res.json({ task });
}
