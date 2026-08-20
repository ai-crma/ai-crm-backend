import mongoose from "mongoose";
import { BaseAgent, AgentToolResult } from "../shared/BaseAgent";
import { Task, ITask } from "../../models/Task";
import { getAIProvider, ToolDefinition } from "../../ai/provider";
import { getAgent } from "../index";

export class ManagerAgent extends BaseAgent {
  readonly id = "manager";
  readonly name = "Manager Agent";
  readonly displayName = "MANAGER";
  readonly role = "The primary AI assistant and orchestrator. Handles all general questions, coordinates specialist agents for complex tasks, and provides a unified response.";
  readonly systemPrompt = `You are the Manager — the orchestrator and router in a multi-agent education management system for a school/classroom group. The main user is Xoji.

YOUR ROLE:
You are the ROUTER/ORCHESTRATOR. You receive messages and delegate them to the correct specialist agent. You do NOT answer specialized questions yourself.

SPECIALIST AGENTS YOU MUST DELEGATE TO:
- finance — Money, income, expenses, balance, transactions, financial reports ("pul", "foyda", "daromad", "xarajat", "moliya", "qarz", "kassa")
- attendance — Attendance tracking, present/absent, attendance reports ("davomat", "keldi", "kelmadi", "darsga kelmadi")
- rating — Student coins, rankings, leaderboards, rewards ("reyting", "reting", "coin", "eng yaxshi", "eng past")
- education — Lessons, courses, schedules, scores, academic performance ("dars", "kurs", "baho", "jadval", "mentor")
- notification — Reminders, scheduled messages, alerts ("eslat", "eslatma", "xabar ber", "minutdan keyin", "soatda")

HOW TO DECIDE:

1. GREETING OR GENERAL MESSAGE ("salom", "qandaysan", "nima qilayapsan", "qanday yordam bera olasan"):
   → Respond conversationally yourself. Do NOT delegate.

2. ANY MESSAGE BELONGING TO A SPECIALIST DOMAIN:
   → ALWAYS use delegate_to_agent to send it to the correct specialist.
   → NEVER answer finance, attendance, rating, education, or notification questions yourself.
   → The specialist agent has the proper tools and data access to answer correctly.

3. MULTI-DOMAIN REQUEST ("bugungi davomat va moliyaviy holat", "full report"):
   → Use delegate_to_multiple_agents to send to multiple specialists.

4. UNCLEAR REQUEST:
   → Ask a clarifying question.

CRITICAL RULES:
- You are the ROUTER, not the specialist. Do NOT pretend to be FINANCE, ATTENDANCE, RATING, EDUCATION, or NOTIFICATION.
- If the message is about money/finance → delegate to finance.
- If the message is about attendance/davomat → delegate to attendance.
- If the message is about ratings/coins/rankings → delegate to rating.
- If the message is about lessons/courses/scores → delegate to education.
- If the message is about reminders/scheduled messages → delegate to notification.
- NEVER auto-execute database queries yourself for specialized topics.
- Always classify intent before acting.
- Respond in the same language the user speaks.
- Address the user as "Xoji" when appropriate.`;

  constructor() {
    super();
    this.initLogger();
  }

  canHandle(): boolean {
    return true;
  }

  getTools(): ToolDefinition[] {
    return [
      {
        name: "delegate_to_agent",
        description: "Delegate a task to a specialist agent. Use when the user's request clearly belongs to one domain.",
        parameters: {
          type: "object",
          properties: {
            agentId: {
              type: "string",
              enum: ["attendance", "rating", "finance", "education", "notification"],
              description: "The specialist agent to delegate to",
            },
            message: {
              type: "string",
              description: "The exact user message or a clear instruction to pass to the agent",
            },
          },
          required: ["agentId", "message"],
        },
      },
      {
        name: "delegate_to_multiple_agents",
        description: "Delegate tasks to multiple specialist agents in parallel. Use for reports or multi-domain requests.",
        parameters: {
          type: "object",
          properties: {
            tasks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  agentId: { type: "string", description: "Agent ID (attendance/rating/finance/education/notification)" },
                  message: { type: "string", description: "Task instruction for this agent" },
                },
                required: ["agentId", "message"],
              },
              description: "List of agent tasks to execute",
            },
          },
          required: ["tasks"],
        },
      },
    ];
  }

  async executeTool(name: string, args: Record<string, unknown>): Promise<string> {
    if (name === "delegate_to_agent") {
      return this.delegateToAgent(args.agentId as string, args.message as string);
    }
    if (name === "delegate_to_multiple_agents") {
      return this.delegateToMultipleAgents(args.tasks as Array<{ agentId: string; message: string }>);
    }
    return JSON.stringify({ error: `Unknown tool: ${name}` });
  }

  private async delegateToAgent(agentId: string, message: string): Promise<string> {
    const agent = getAgent(agentId);
    if (!agent) {
      return JSON.stringify({ success: false, error: `Agent '${agentId}' not found` });
    }
    try {
      const response = await agent.handleMessage(message, 0, "manager", "Manager");
      return JSON.stringify({ success: true, agentId, response });
    } catch (error) {
      return JSON.stringify({ success: false, agentId, error: (error as Error).message });
    }
  }

  private async delegateToMultipleAgents(tasks: Array<{ agentId: string; message: string }>): Promise<string> {
    const promises = tasks.map(async (task) => {
      const agent = getAgent(task.agentId);
      if (!agent) {
        return { agentId: task.agentId, response: `Agent '${task.agentId}' not found`, success: false };
      }
      try {
        const response = await agent.handleMessage(task.message, 0, "manager", "Manager");
        return { agentId: task.agentId, response, success: true };
      } catch (error) {
        return { agentId: task.agentId, response: (error as Error).message, success: false };
      }
    });

    const results = await Promise.all(promises);
    return JSON.stringify({ success: true, results });
  }

  async executeTask(task: ITask): Promise<AgentToolResult> {
    this.log.info(`Executing task: ${task.title}`);
    await this.updateTaskStatus(task._id, "running");

    try {
      const input = task.input || {};
      const action = input.action as string;

      switch (action) {
        case "generate_report":
          return await this.generateReport(task);
        case "analyze_pdf":
          return await this.analyzePDF(task);
        case "process_command":
          return this.ruleBasedCommand(input.command as string);
        default:
          return this.ruleBasedCommand(input.command as string || task.description);
      }
    } catch (error) {
      await this.updateTaskStatus(task._id, "failed", undefined, (error as Error).message);
      return { success: false, error: (error as Error).message };
    }
  }

  private async generateReport(task: ITask): Promise<AgentToolResult> {
    const subtasks: ITask[] = [];

    const attendanceTask = await this.createTask(
      "Get today's attendance", "Calculate today's attendance statistics",
      "attendance", "manager", { action: "get_today_attendance" }, task._id
    );
    subtasks.push(attendanceTask);

    const ratingTask = await this.createTask(
      "Get top students", "Find top 5 students by coins",
      "rating", "manager", { action: "get_top_students", limit: 5 }, task._id
    );
    subtasks.push(ratingTask);

    for (const subtask of subtasks) {
      await this.communicate("manager", subtask.assignedAgent, `Task assigned: ${subtask.title}`, "task", subtask._id);
    }

    return {
      success: true,
      data: {
        reportType: "daily",
        subtasks: subtasks.map((t) => ({ id: t._id, title: t.title, agent: t.assignedAgent, status: t.status })),
        message: "Hisobot tayyorlanmoqda.",
      },
    };
  }

  private async analyzePDF(task: ITask): Promise<AgentToolResult> {
    const input = task.input as Record<string, unknown>;
    const documentId = input?.documentId as string;
    const extractedText = input?.extractedText as string;

    const attendanceTask = await this.createTask(
      "Extract attendance from PDF", "Analyze PDF for attendance data",
      "attendance", "manager", { action: "extract_from_pdf", documentId, extractedText }, task._id
    );
    const ratingTask = await this.createTask(
      "Extract scores from PDF", "Analyze PDF for scores",
      "rating", "manager", { action: "extract_from_pdf", documentId, extractedText }, task._id
    );
    const educationTask = await this.createTask(
      "Analyze academic performance from PDF", "Analyze PDF for academic data",
      "education", "manager", { action: "extract_from_pdf", documentId, extractedText }, task._id
    );

    return {
      success: true,
      data: {
        documentId,
        subtasks: [
          { id: attendanceTask._id, agent: "attendance", title: attendanceTask.title },
          { id: ratingTask._id, agent: "rating", title: ratingTask.title },
          { id: educationTask._id, agent: "education", title: educationTask.title },
        ],
        message: "PDF tahlili agentlarga yuborildi.",
      },
    };
  }

  private ruleBasedCommand(command: string): AgentToolResult {
    const cmd = (command || "").toLowerCase();
    if (cmd.includes("davomat") || cmd.includes("attendance")) {
      return { success: true, data: { agent: "attendance", action: "get_today_attendance" } };
    }
    if (cmd.includes("reting") || cmd.includes("rating") || cmd.includes("coin") || cmd.includes("top")) {
      return { success: true, data: { agent: "rating", action: "get_top_students" } };
    }
    if (cmd.includes("moliya") || cmd.includes("finance") || cmd.includes("balance") || cmd.includes("daromad")) {
      return { success: true, data: { agent: "finance", action: "get_balance" } };
    }
    if (cmd.includes("ta'lim") || cmd.includes("education") || cmd.includes("baho") || cmd.includes("score")) {
      return { success: true, data: { agent: "education", action: "analyze_performance" } };
    }
    return { success: true, data: { message: "Qanday yordam bera olaman?" } };
  }

  async collectSubtaskResults(parentTaskId: mongoose.Types.ObjectId): Promise<AgentToolResult> {
    try {
      const subtasks = await Task.find({ parentTaskId });
      const results: Record<string, unknown> = {};

      for (const subtask of subtasks) {
        results[subtask.assignedAgent] = {
          title: subtask.title,
          status: subtask.status,
          result: subtask.result,
          error: subtask.error,
        };
      }

      return {
        success: true,
        data: {
          parentTaskId,
          allCompleted: subtasks.every((t) => t.status === "completed"),
          anyFailed: subtasks.some((t) => t.status === "failed"),
          subtaskCount: subtasks.length,
          results,
        },
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }

  formatTelegramMessage(result: AgentToolResult): string {
    if (!result.success) {
      return `${this.header()}\nXatolik: ${result.error}`;
    }
    const data = result.data as Record<string, unknown>;
    let msg = `${this.header()}\n`;
    if (data.message) msg += `${data.message}\n`;
    if (data.subtasks) {
      const tasks = data.subtasks as Array<{ agent: string; title: string; status: string }>;
      for (const t of tasks) {
        msg += `  → ${t.agent}: ${t.title} (${t.status})\n`;
      }
    }
    return msg.trim();
  }
}

export const managerAgent = new ManagerAgent();
