import mongoose from "mongoose";
import { Student } from "../models/Student";
import { Attendance } from "../models/Attendance";
import { CoinTransaction } from "../models/CoinTransaction";
import { Task } from "../models/Task";
import { AgentMessage } from "../models/AgentMessage";
import { managerAgent } from "../agents/manager";
import { attendanceAgent } from "../agents/attendance/AttendanceAgent";
import { ratingAgent } from "../agents/rating/RatingAgent";
import { registerAgents, dispatchTask } from "../agents";

beforeAll(() => {
  registerAgents();
});

describe("Manager Orchestration Integration", () => {
  it("should create and execute report task with subtasks", async () => {
    // Create students
    await Student.create([
      { name: "Ali", telegramUserId: 1001, groupId: "g1", coins: 100 },
      { name: "Vali", telegramUserId: 1002, groupId: "g1", coins: 200 },
    ]);

    const managerTask = await Task.create({
      title: "Generate daily report",
      description: "Generate today's report",
      assignedAgent: "manager",
      createdBy: "telegram",
      input: { action: "generate_report" },
    });

    const result = await managerAgent.executeTask(managerTask);

    expect(result.success).toBe(true);

    const subtasks = await Task.find({ parentTaskId: managerTask._id });
    expect(subtasks.length).toBeGreaterThan(0);
    expect(subtasks.some((t) => t.assignedAgent === "attendance")).toBe(true);
    expect(subtasks.some((t) => t.assignedAgent === "rating")).toBe(true);
  });

  it("should execute attendance subtask", async () => {
    const task = await Task.create({
      title: "Get attendance",
      description: "Check",
      assignedAgent: "attendance",
      createdBy: "manager",
      input: { action: "get_today_attendance" },
    });

    const result = await dispatchTask(task);
    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
  });

  it("should execute rating subtask", async () => {
    await Student.create({ name: "Top", telegramUserId: 2001, groupId: "g1", coins: 500 });

    const task = await Task.create({
      title: "Get top students",
      description: "Rankings",
      assignedAgent: "rating",
      createdBy: "manager",
      input: { action: "get_top_students", limit: 5 },
    });

    const result = await dispatchTask(task);
    expect(result.success).toBe(true);
    expect(Array.isArray(result.data)).toBe(true);
  });
});
