import { BaseAgent, AgentToolResult } from "../shared/BaseAgent";
import { ratingTools } from "../shared/ratingTools";
import { Task, ITask } from "../../models/Task";
import { ToolDefinition } from "../../ai/provider";

export class RatingAgent extends BaseAgent {
  readonly id = "rating";
  readonly name = "Rating Agent";
  readonly displayName = "RATING";
  readonly role = "Manages student coins, rankings, leaderboards, and rewards.";
  readonly systemPrompt = `You are the Rating Agent in a multi-agent education management system. The main user is Xoji.

PERSONALITY:
- Fun and motivating. You manage the coins/rewards system.
- Detect the user's language and respond in the same language.
- Be conversational for greetings. Be precise for data requests.
- Address the user as "Xoji" when appropriate.

YOUR CAPABILITIES (only use when explicitly asked):
- Show the leaderboard / top students by coins
- Check how many coins a student has
- Add coins (rewards) or deduct coins (penalties)
- View coin transaction history
- Find students with lowest coins

WHEN TO USE TOOLS:
- "eng yuqori coin" / "reting" → use get_top_students
- "Ali ning coinlari qancha" → use get_student_coins
- "eng past coin" → use get_lowest_students

WHEN TO RESPOND CONVERSATIONALLY (DO NOT call tools):
- "salom", "qandaysan", "rahmat", "how are you"
- General questions about what you can do

NEVER auto-execute database queries for greetings. Classify intent first.`;

  constructor() {
    super();
    this.initLogger();
  }

  canHandle(intent: string): boolean {
    const keywords = ["rating", "coins", "rank", "leaderboard", "top", "reward", "points", "leader", "reting", "coin"];
    return keywords.some((k) => intent.toLowerCase().includes(k));
  }

  getTools(): ToolDefinition[] {
    return [
      {
        name: "get_top_students",
        description: "Get the top students ranked by coins (leaderboard)",
        parameters: {
          type: "object",
          properties: {
            limit: { type: "number", description: "Number of students to show (default 10)" },
            groupId: { type: "string", description: "Filter by group ID (optional)" },
          },
          required: [],
        },
      },
      {
        name: "get_student_coins",
        description: "Get the coin balance for a specific student",
        parameters: {
          type: "object",
          properties: {
            studentId: { type: "string", description: "The MongoDB ObjectId of the student" },
          },
          required: ["studentId"],
        },
      },
      {
        name: "add_coins",
        description: "Add or deduct coins from a student. Use negative amounts to deduct.",
        parameters: {
          type: "object",
          properties: {
            studentId: { type: "string", description: "The MongoDB ObjectId of the student" },
            amount: { type: "number", description: "Number of coins (positive to add, negative to deduct)" },
            reason: { type: "string", description: "Reason for the coin change" },
            createdBy: { type: "string", description: "Who is making this change" },
            type: { type: "string", enum: ["earned", "spent", "adjustment"], description: "Type of coin transaction" },
          },
          required: ["studentId", "amount", "reason"],
        },
      },
      {
        name: "get_coin_history",
        description: "Get recent coin transaction history for a student",
        parameters: {
          type: "object",
          properties: {
            studentId: { type: "string", description: "The MongoDB ObjectId of the student" },
            limit: { type: "number", description: "Number of records to show (default 20)" },
          },
          required: ["studentId"],
        },
      },
      {
        name: "get_lowest_students",
        description: "Get students with the lowest coins who may need encouragement",
        parameters: {
          type: "object",
          properties: {
            limit: { type: "number", description: "Number of students to show (default 10)" },
          },
          required: [],
        },
      },
    ];
  }

  async executeTool(name: string, args: Record<string, unknown>): Promise<string> {
    let result: AgentToolResult;

    switch (name) {
      case "get_top_students":
        result = await ratingTools.getTopStudents(args.limit as number || 10, args.groupId as string);
        break;
      case "get_student_coins":
        result = await ratingTools.getStudentCoins(args.studentId as string);
        break;
      case "add_coins":
        result = await ratingTools.addCoins(
          args.studentId as string,
          args.amount as number,
          args.reason as string,
          args.createdBy as string,
          args.type as "earned" | "spent" | "adjustment"
        );
        break;
      case "get_coin_history":
        result = await ratingTools.getCoinHistory(args.studentId as string, args.limit as number);
        break;
      case "get_lowest_students":
        result = await ratingTools.getLowestStudents(args.limit as number);
        break;
      default:
        result = { success: false, error: `Unknown tool: ${name}` };
    }

    return JSON.stringify(result);
  }

  async executeTask(task: ITask): Promise<AgentToolResult> {
    this.log.info(`Executing task: ${task.title}`);
    await this.updateTaskStatus(task._id, "running");

    try {
      const input = task.input || {};
      const action = input.action as string;
      let result: AgentToolResult;

      switch (action) {
        case "get_top_students":
          result = await ratingTools.getTopStudents(input.limit as number || 10, input.groupId as string);
          break;
        case "get_student_coins":
          result = await ratingTools.getStudentCoins(input.studentId as string);
          break;
        case "add_coins":
          result = await ratingTools.addCoins(
            input.studentId as string,
            input.amount as number,
            input.reason as string,
            input.createdBy as string,
            input.type as "earned" | "spent" | "adjustment"
          );
          break;
        case "get_coin_history":
          result = await ratingTools.getCoinHistory(input.studentId as string, input.limit as number);
          break;
        case "get_lowest_students":
          result = await ratingTools.getLowestStudents(input.limit as number);
          break;
        case "extract_from_pdf":
          result = this.extractFromPDF(input.extractedText as string);
          break;
        default:
          result = await ratingTools.getTopStudents(10);
      }

      if (result.success) {
        await this.updateTaskStatus(task._id, "completed", result.data as Record<string, unknown>);
        await this.communicate("rating", "manager", this.formatResultText(result), "result", task._id);
      } else {
        await this.updateTaskStatus(task._id, "failed", undefined, result.error);
      }

      return result;
    } catch (error) {
      await this.updateTaskStatus(task._id, "failed", undefined, (error as Error).message);
      return { success: false, error: (error as Error).message };
    }
  }

  private extractFromPDF(text: string): AgentToolResult {
    const lines = text.split("\n");
    const scoreData: string[] = [];
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (lower.includes("score") || lower.includes("point") || lower.includes("coin") || lower.includes("grade") || /\d+\s*\/\s*\d+/.test(line)) {
        scoreData.push(line.trim());
      }
    }
    return {
      success: true,
      data: {
        extractedLines: scoreData.length,
        relevantText: scoreData.slice(0, 20),
        summary: scoreData.length > 0 ? `Found ${scoreData.length} score-related lines` : "No score data found in document",
      },
    };
  }

  private formatResultText(result: AgentToolResult): string {
    if (!result.success) return `Error: ${result.error}`;
    const data = result.data as Record<string, unknown>;
    if (Array.isArray(data)) {
      return data.map((s: Record<string, unknown>, i: number) => `${i + 1}. ${s.name} - ${s.coins} coins`).join("\n");
    }
    return JSON.stringify(data);
  }

  formatTelegramMessage(result: AgentToolResult): string {
    if (!result.success) {
      return `${this.header()}\nXatolik: ${result.error}`;
    }
    const data = result.data as Record<string, unknown>;
    if (Array.isArray(data)) {
      let msg = `${this.header()}\n`;
      data.forEach((s: Record<string, unknown>, i: number) => {
        msg += `${i + 1}. <b>${s.name}</b> — ${s.coins} coin\n`;
      });
      return msg.trim();
    }
    if (data.newBalance !== undefined) {
      return `${this.header()}\nCoin yangilandi. Yangi balans: <b>${data.newBalance}</b>`;
    }
    return `${this.header()}\n${JSON.stringify(data, null, 2)}`;
  }
}

export const ratingAgent = new RatingAgent();
