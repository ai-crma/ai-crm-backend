import mongoose from "mongoose";
import { Task } from "../models/Task";
import { AgentMessage } from "../models/AgentMessage";
import { dispatchTask } from "../agents";
import { managerAgent } from "../agents/manager";
import { attendanceAgent } from "../agents/attendance/AttendanceAgent";
import { ratingAgent } from "../agents/rating/RatingAgent";
import { registerAgents } from "../agents";

beforeAll(() => {
  registerAgents();
});

describe("Agent Communication", () => {
  it("should create agent message", async () => {
    const msg = await AgentMessage.create({
      fromAgent: "manager",
      toAgent: "attendance",
      message: "Check today's attendance",
      type: "task",
    });

    expect(msg.fromAgent).toBe("manager");
    expect(msg.toAgent).toBe("attendance");
    expect(msg.type).toBe("task");
  });

  it("should track all message types", async () => {
    const types = ["task", "result", "question", "notification", "error", "system"] as const;
    for (const type of types) {
      const msg = await AgentMessage.create({
        fromAgent: "manager",
        toAgent: "rating",
        message: `Test ${type}`,
        type,
      });
      expect(msg.type).toBe(type);
    }
  });

  it("should dispatch task to attendance agent", async () => {
    const task = await Task.create({
      title: "Get attendance",
      description: "Check attendance",
      assignedAgent: "attendance",
      createdBy: "manager",
      input: { action: "get_today_attendance" },
    });

    const result = await dispatchTask(task);
    expect(result.success).toBe(true);
  });

  it("should dispatch task to rating agent", async () => {
    const task = await Task.create({
      title: "Get top students",
      description: "Rankings",
      assignedAgent: "rating",
      createdBy: "manager",
      input: { action: "get_top_students", limit: 5 },
    });

    const result = await dispatchTask(task);
    expect(result.success).toBe(true);
  });

  it("should handle unknown agent gracefully", async () => {
    const task = await Task.create({
      title: "Unknown agent task",
      description: "Test",
      assignedAgent: "nonexistent",
      createdBy: "test",
    });

    const result = await dispatchTask(task);
    expect(result.success).toBe(false);
    expect(result.error).toContain("not found");
  });
});
