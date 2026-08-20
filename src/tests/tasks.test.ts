import { Task } from "../models/Task";

describe("Tasks", () => {
  it("should create a task", async () => {
    const task = await Task.create({
      title: "Test Task",
      description: "Test description",
      assignedAgent: "attendance",
      createdBy: "manager",
      input: { action: "get_today_attendance" },
    });

    expect(task.title).toBe("Test Task");
    expect(task.status).toBe("pending");
    expect(task.assignedAgent).toBe("attendance");
  });

  it("should update task status", async () => {
    const task = await Task.create({
      title: "Status Test",
      description: "Test",
      assignedAgent: "rating",
      createdBy: "manager",
    });

    task.status = "running";
    await task.save();
    expect(task.status).toBe("running");

    task.status = "completed";
    task.completedAt = new Date();
    task.result = { top: ["Ali", "Vali"] };
    await task.save();

    expect(task.status).toBe("completed");
    expect(task.completedAt).toBeDefined();
    expect(task.result).toBeDefined();
  });

  it("should create subtasks with parent reference", async () => {
    const parent = await Task.create({
      title: "Parent Task",
      description: "Generate report",
      assignedAgent: "manager",
      createdBy: "telegram",
    });

    const child1 = await Task.create({
      title: "Child 1",
      description: "Check attendance",
      assignedAgent: "attendance",
      createdBy: "manager",
      parentTaskId: parent._id,
    });

    const child2 = await Task.create({
      title: "Child 2",
      description: "Get rankings",
      assignedAgent: "rating",
      createdBy: "manager",
      parentTaskId: parent._id,
    });

    const children = await Task.find({ parentTaskId: parent._id });
    expect(children.length).toBe(2);
  });

  it("should track task priority", async () => {
    const urgent = await Task.create({
      title: "Urgent",
      description: "Urgent task",
      assignedAgent: "finance",
      createdBy: "manager",
      priority: "urgent",
    });

    expect(urgent.priority).toBe("urgent");
  });

  it("should support all status types", async () => {
    const statuses = ["pending", "running", "completed", "failed", "cancelled"] as const;
    for (const status of statuses) {
      const task = await Task.create({
        title: `Task ${status}`,
        description: "Test",
        assignedAgent: "manager",
        createdBy: "test",
        status,
      });
      expect(task.status).toBe(status);
    }
  });
});
