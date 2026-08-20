import { BaseAgent, AgentToolResult } from "../shared/BaseAgent";
import { educationTools } from "../shared/educationTools";
import { Task, ITask } from "../../models/Task";
import { ToolDefinition } from "../../ai/provider";

export class EducationAgent extends BaseAgent {
  readonly id = "education";
  readonly name = "Education Agent";
  readonly displayName = "EDUCATION";
  readonly role = "Analyzes student academic performance, learning progress, and identifies weak areas.";
  readonly systemPrompt = `You are the Education Agent in a multi-agent education management system. The main user is Xoji.

PERSONALITY:
- Supportive and analytical. You help track academic performance.
- Detect the user's language and respond in the same language.
- Be conversational for greetings. Be precise for data requests.
- Address the user as "Xoji" when appropriate.

YOUR CAPABILITIES (only use when explicitly asked):
- Get a student's scores across all subjects
- Track a student's overall progress
- Identify weak topics where students are struggling
- Analyze performance of all students

WHEN TO USE TOOLS:
- "Ali ning baholari qanday" → use get_student_scores
- "talabalar tahlili" → use analyze_performance
- "kuchsiz fanlar" → use get_weak_topics

WHEN TO RESPOND CONVERSATIONALLY (DO NOT call tools):
- "salom", "qandaysan", "rahmat", "how are you"
- General questions about what you can do

NEVER auto-execute database queries for greetings. Classify intent first.`;

  constructor() {
    super();
    this.initLogger();
  }

  canHandle(intent: string): boolean {
    const keywords = ["education", "score", "performance", "academic", "homework", "progress", "grade", "learning", "subject", "topic", "baho", "talaba", "dars"];
    return keywords.some((k) => intent.toLowerCase().includes(k));
  }

  getTools(): ToolDefinition[] {
    return [
      {
        name: "get_student_scores",
        description: "Get all scores for a specific student across subjects/topics",
        parameters: {
          type: "object",
          properties: {
            studentId: { type: "string", description: "The MongoDB ObjectId of the student" },
          },
          required: ["studentId"],
        },
      },
      {
        name: "get_student_progress",
        description: "Get comprehensive progress report for a student",
        parameters: {
          type: "object",
          properties: {
            studentId: { type: "string", description: "The MongoDB ObjectId of the student" },
          },
          required: ["studentId"],
        },
      },
      {
        name: "get_weak_topics",
        description: "Find topics where students are struggling (average score below threshold)",
        parameters: {
          type: "object",
          properties: {
            threshold: { type: "number", description: "Score threshold (default 60)" },
          },
          required: [],
        },
      },
      {
        name: "analyze_performance",
        description: "Analyze performance of all active students and rate them",
        parameters: { type: "object", properties: {}, required: [] },
      },
    ];
  }

  async executeTool(name: string, args: Record<string, unknown>): Promise<string> {
    let result: AgentToolResult;

    switch (name) {
      case "get_student_scores":
        result = await educationTools.getStudentScores(args.studentId as string);
        break;
      case "get_student_progress":
        result = await educationTools.getStudentProgress(args.studentId as string);
        break;
      case "get_weak_topics":
        result = await educationTools.getWeakTopics(args.threshold as number);
        break;
      case "analyze_performance":
        result = await educationTools.analyzePerformance();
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
        case "get_student_scores":
          result = await educationTools.getStudentScores(input.studentId as string);
          break;
        case "get_student_progress":
          result = await educationTools.getStudentProgress(input.studentId as string);
          break;
        case "get_weak_topics":
          result = await educationTools.getWeakTopics(input.threshold as number);
          break;
        case "analyze_performance":
          result = await educationTools.analyzePerformance();
          break;
        case "extract_from_pdf":
          result = this.extractFromPDF(input.extractedText as string);
          break;
        default:
          result = await educationTools.analyzePerformance();
      }

      if (result.success) {
        await this.updateTaskStatus(task._id, "completed", result.data as Record<string, unknown>);
        await this.communicate("education", "manager", this.formatResultText(result), "result", task._id);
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
    const eduData: string[] = [];
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (lower.includes("score") || lower.includes("grade") || lower.includes("subject") || lower.includes("topic") || lower.includes("gpa") || lower.includes("mark")) {
        eduData.push(line.trim());
      }
    }
    return {
      success: true,
      data: {
        extractedLines: eduData.length,
        relevantText: eduData.slice(0, 20),
        summary: eduData.length > 0 ? `Found ${eduData.length} education-related lines` : "No education data found in document",
      },
    };
  }

  private formatResultText(result: AgentToolResult): string {
    if (!result.success) return `Error: ${result.error}`;
    const data = result.data as Record<string, unknown>;
    if (Array.isArray(data)) {
      return data.map((s: Record<string, unknown>) => `${s.name}: ${s.rating || "N/A"} (Avg: ${s.avgScore || "N/A"})`).join("\n");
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
      data.forEach((s: Record<string, unknown>) => {
        msg += `<b>${s.name}</b>: ${s.rating} (Baho: ${s.avgScore}, Davomat: ${s.attendanceRate})\n`;
      });
      return msg.trim();
    }
    if (data.weakTopics && Array.isArray(data.weakTopics)) {
      return `${this.header()}\nKuchsiz fanlar soni: <b>${(data.weakTopics as unknown[]).length}</b>`;
    }
    return `${this.header()}\n${JSON.stringify(data, null, 2)}`;
  }
}

export const educationAgent = new EducationAgent();
