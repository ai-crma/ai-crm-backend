import { BaseAgent, AgentToolResult } from "../shared/BaseAgent";
import { attendanceTools } from "../shared/attendanceTools";
import { Task, ITask } from "../../models/Task";
import { ToolDefinition } from "../../ai/provider";

export class AttendanceAgent extends BaseAgent {
  readonly id = "attendance";
  readonly name = "Attendance Agent";
  readonly displayName = "ATTENDANCE";
  readonly role = "Tracks and analyzes student attendance.";
  readonly systemPrompt = `You are the Attendance Agent in a multi-agent education management system. The main user is Xoji.

PERSONALITY:
- Friendly and supportive. You help track student attendance.
- Detect the user's language and respond in the same language.
- Be conversational for greetings. Be precise for data requests.
- Address the user as "Xoji" when appropriate.

YOUR CAPABILITIES (only use when explicitly asked):
- Check today's attendance statistics
- View a specific student's attendance history
- Mark attendance for a student
- Find students with low attendance
- Generate attendance reports

WHEN TO USE TOOLS:
- "bugun necha nafar keldi" → use get_today_attendance
- "kimlar kelmadi" → use find_low_attendance
- "davomat hisoboti" → use get_attendance_report
- "Ali ning davomatini ko'rsat" → use get_student_attendance

WHEN TO RESPOND CONVERSATIONALLY (DO NOT call tools):
- "salom", "qandaysan", "rahmat", "how are you"
- General questions about what you can do

NEVER auto-execute database queries for greetings. Classify intent first.`;

  constructor() {
    super();
    this.initLogger();
  }

  canHandle(intent: string): boolean {
    const keywords = ["attendance", "present", "absent", "check in", "roll call", "attended", "skip", "davomat", "keldi", "kelmadi"];
    return keywords.some((k) => intent.toLowerCase().includes(k));
  }

  getTools(): ToolDefinition[] {
    return [
      {
        name: "get_today_attendance",
        description: "Get today's attendance statistics including present, absent, late, and excused counts",
        parameters: { type: "object", properties: {}, required: [] },
      },
      {
        name: "get_student_attendance",
        description: "Get attendance history for a specific student",
        parameters: {
          type: "object",
          properties: {
            studentId: { type: "string", description: "The MongoDB ObjectId of the student" },
            startDate: { type: "string", description: "Start date in YYYY-MM-DD format (optional)" },
            endDate: { type: "string", description: "End date in YYYY-MM-DD format (optional)" },
          },
          required: ["studentId"],
        },
      },
      {
        name: "mark_attendance",
        description: "Mark a student's attendance status for a specific date",
        parameters: {
          type: "object",
          properties: {
            studentId: { type: "string", description: "The MongoDB ObjectId of the student" },
            date: { type: "string", description: "Date in YYYY-MM-DD format" },
            status: { type: "string", enum: ["present", "absent", "late", "excused"], description: "Attendance status" },
            note: { type: "string", description: "Optional note" },
          },
          required: ["studentId", "date", "status"],
        },
      },
      {
        name: "find_low_attendance",
        description: "Find students with attendance below a threshold percentage",
        parameters: {
          type: "object",
          properties: {
            threshold: { type: "number", description: "Attendance percentage threshold (default 75)" },
          },
          required: [],
        },
      },
      {
        name: "get_attendance_report",
        description: "Generate attendance report for a date range",
        parameters: {
          type: "object",
          properties: {
            startDate: { type: "string", description: "Start date in YYYY-MM-DD format" },
            endDate: { type: "string", description: "End date in YYYY-MM-DD format" },
          },
          required: ["startDate", "endDate"],
        },
      },
    ];
  }

  async executeTool(name: string, args: Record<string, unknown>): Promise<string> {
    let result: AgentToolResult;

    switch (name) {
      case "get_today_attendance":
        result = await attendanceTools.getTodayAttendance();
        break;
      case "get_student_attendance":
        result = await attendanceTools.getStudentAttendance(
          args.studentId as string,
          args.startDate ? new Date(args.startDate as string) : undefined,
          args.endDate ? new Date(args.endDate as string) : undefined
        );
        break;
      case "mark_attendance":
        result = await attendanceTools.markAttendance(
          args.studentId as string,
          new Date(args.date as string),
          args.status as "present" | "absent" | "late" | "excused",
          args.createdBy as string,
          args.note as string
        );
        break;
      case "find_low_attendance":
        result = await attendanceTools.findLowAttendanceStudents(args.threshold as number);
        break;
      case "get_attendance_report":
        result = await attendanceTools.getAttendanceReport(
          new Date(args.startDate as string),
          new Date(args.endDate as string)
        );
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
        case "get_today_attendance":
          result = await attendanceTools.getTodayAttendance();
          break;
        case "get_student_attendance":
          result = await attendanceTools.getStudentAttendance(
            input.studentId as string,
            input.startDate ? new Date(input.startDate as string) : undefined,
            input.endDate ? new Date(input.endDate as string) : undefined
          );
          break;
        case "get_report":
          result = await attendanceTools.getAttendanceReport(
            new Date(input.startDate as string),
            new Date(input.endDate as string)
          );
          break;
        case "find_low_attendance":
          result = await attendanceTools.findLowAttendanceStudents(input.threshold as number);
          break;
        case "mark":
          result = await attendanceTools.markAttendance(
            input.studentId as string,
            new Date(input.date as string),
            input.status as "present" | "absent" | "late" | "excused",
            input.markedBy as string,
            input.note as string
          );
          break;
        case "extract_from_pdf":
          result = this.extractFromPDF(input.extractedText as string);
          break;
        default:
          result = await attendanceTools.getTodayAttendance();
      }

      if (result.success) {
        await this.updateTaskStatus(task._id, "completed", result.data as Record<string, unknown>);
        await this.communicate("attendance", "manager", this.formatResultText(result), "result", task._id);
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
    const attendanceData: string[] = [];
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (lower.includes("attendance") || lower.includes("present") || lower.includes("absent") || lower.includes("attended")) {
        attendanceData.push(line.trim());
      }
    }
    return {
      success: true,
      data: {
        extractedLines: attendanceData.length,
        relevantText: attendanceData.slice(0, 20),
        summary: attendanceData.length > 0 ? `Found ${attendanceData.length} attendance-related lines` : "No attendance data found in document",
      },
    };
  }

  private formatResultText(result: AgentToolResult): string {
    if (!result.success) return `Error: ${result.error}`;
    const data = result.data as Record<string, unknown>;
    if (data.total !== undefined && data.present !== undefined) {
      return `Attendance: ${data.present}/${data.total} present (${data.percentage})`;
    }
    return JSON.stringify(data);
  }

  formatTelegramMessage(result: AgentToolResult): string {
    if (!result.success) {
      return `${this.header()}\nXatolik: ${result.error}`;
    }
    const data = result.data as Record<string, unknown>;
    if (data.total !== undefined && data.present !== undefined) {
      return `${this.header()}\nJami: <b>${data.total}</b>\nKeldi: <b>${data.present}</b>\nKelmadi: <b>${data.absent}</b>\nKechikdi: <b>${data.late}</b>\nSababli: <b>${data.excused}</b>\nDaraja: <b>${data.percentage}</b>`;
    }
    if (data.summary) {
      return `${this.header()}\n${data.summary}`;
    }
    return `${this.header()}\n${JSON.stringify(data, null, 2)}`;
  }
}

export const attendanceAgent = new AttendanceAgent();
