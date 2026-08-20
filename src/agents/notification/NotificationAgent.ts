import { BaseAgent, AgentToolResult } from "../shared/BaseAgent";
import { Notification } from "../../models/Notification";
import { Reminder } from "../../models/Reminder";
import { Task, ITask } from "../../models/Task";
import { ToolDefinition } from "../../ai/provider";
import { parseTimeExpression, formatTashkentDateTime } from "../../utils/timezone";

const LINE = "━━━━━━━━━━━━━━━━━━━━";

export class NotificationAgent extends BaseAgent {
  readonly id = "notification";
  readonly name = "Notification Agent";
  readonly displayName = "NOTIFICATION";
  readonly role = "Manages notifications, alerts, and scheduled reminders with real Telegram delivery.";
  readonly systemPrompt = `You are the Notification Agent in a multi-agent education management system. The main user is Xoji.

PERSONALITY:
- Helpful and reliable. You manage notifications, alerts, and reminders.
- Detect the user's language and respond in the same language.
- Be conversational for greetings. Be precise for data requests.
- Address the user as "Xoji" when appropriate.

YOUR CAPABILITIES:
- Create scheduled reminders that will be delivered via Telegram at the specified time
- Send immediate notifications to users
- List recent notifications
- Check unread notification count
- Mark notifications as read

WHEN TO USE TOOLS:
- "ertaga soat 14:00 da eslat" / "2 daqiqadan keyin eslat" / "30 minutdan keyin menga eslat" → use create_reminder
- "eslatma qo'y" → use create_reminder
- "xabar yubor" → use send_notification
- "oxirgi xabarlar" → use get_notifications
- "o'qilmagan xabarlar" → use get_unread_count

WHEN TO RESPOND CONVERSATIONALLY (DO NOT call tools):
- "salom", "qandaysan", "rahmat", "how are you"
- General questions about what you can do

CRITICAL RULES FOR REMINDERS:
- When the user asks for a reminder, you MUST use the create_reminder tool.
- For time expressions like "ertaga soat 14:00", "2 daqiqadan keyin", "30 minutdan keyin" — use create_reminder.
- Only provide "message" and "timeExpression" parameters. The user ID is handled automatically.
- The reminder will be stored in the database and delivered automatically at the scheduled time.
- Never say the reminder has been "sent" (yuborildi) — say it has been "scheduled/set" (qo'yildi).
- If the user says "eslat" or "eslatma" without a specific time, ask for clarification.
- NEVER automatically execute database queries for greetings. Classify intent first.`;

  constructor() {
    super();
    this.initLogger();
  }

  canHandle(intent: string): boolean {
    const keywords = ["notify", "notification", "alert", "warn", "remind", "remind", "message", "send", "xabar", "ogohlantirish", "eslat", "eslatma"];
    return keywords.some((k) => intent.toLowerCase().includes(k));
  }

  getTools(): ToolDefinition[] {
    return [
      {
        name: "create_reminder",
        description: "Create a scheduled reminder that will be delivered to the user via Telegram at the specified time. The time should be parsed from natural language (e.g., 'ertaga soat 14:00', '2 daqiqadan keyin', '30 minutdan keyin').",
        parameters: {
          type: "object",
          properties: {
            message: { type: "string", description: "The reminder message to deliver" },
            timeExpression: { type: "string", description: "Natural language time expression like 'ertaga soat 14:00', '2 daqiqadan keyin', 'bugun soat 18:00'" },
          },
          required: ["message", "timeExpression"],
        },
      },
      {
        name: "send_notification",
        description: "Send a notification to users",
        parameters: {
          type: "object",
          properties: {
            title: { type: "string", description: "Notification title" },
            message: { type: "string", description: "Notification message body" },
            type: { type: "string", enum: ["info", "warning", "error", "success"], description: "Notification type" },
            targetUserId: { type: "number", description: "Target Telegram user ID (optional)" },
          },
          required: ["title", "message"],
        },
      },
      {
        name: "get_notifications",
        description: "Get recent notifications",
        parameters: {
          type: "object",
          properties: {
            targetUserId: { type: "number", description: "Filter by target user ID (optional)" },
            limit: { type: "number", description: "Number of notifications (default 20)" },
          },
          required: [],
        },
      },
      {
        name: "get_unread_count",
        description: "Get count of unread notifications",
        parameters: {
          type: "object",
          properties: {
            targetUserId: { type: "number", description: "Filter by target user ID (optional)" },
          },
          required: [],
        },
      },
      {
        name: "mark_read",
        description: "Mark a notification as read",
        parameters: {
          type: "object",
          properties: {
            notificationId: { type: "string", description: "The MongoDB ObjectId of the notification" },
          },
          required: ["notificationId"],
        },
      },
    ];
  }

  async executeTool(name: string, args: Record<string, unknown>): Promise<string> {
    let result: AgentToolResult;

    switch (name) {
      case "create_reminder":
        result = await this.createReminder(
          args.message as string,
          args.timeExpression as string,
          args.targetUserId as number,
          args.targetUsername as string
        );
        break;
      case "send_notification":
        result = await this.sendNotification(
          args.title as string,
          args.message as string,
          (args.type as "info" | "warning" | "error" | "success") || "info",
          args.targetUserId as number
        );
        break;
      case "get_notifications":
        result = await this.getNotifications(args.targetUserId as number, args.limit as number);
        break;
      case "get_unread_count":
        result = await this.getUnreadCount(args.targetUserId as number);
        break;
      case "mark_read":
        result = await this.markAsRead(args.notificationId as string);
        break;
      default:
        result = { success: false, error: `Unknown tool: ${name}` };
    }

    return JSON.stringify(result);
  }

  private async createReminder(
    message: string,
    timeExpression: string,
    targetUserId: number,
    targetUsername?: string
  ): Promise<AgentToolResult> {
    try {
      const parsed = parseTimeExpression(timeExpression);
      if (!parsed) {
        return {
          success: false,
          error: "Vaqt ifodasini tushunib bo'lmadi. Iltimos, aniqroq vaqt kiriting. Masalan: 'ertaga soat 14:00', '2 daqiqadan keyin', 'bugun soat 18:00'.",
        };
      }

      if (parsed.date.getTime() <= Date.now()) {
        return {
          success: false,
          error: "Eslatma vaqti o'tib ketgan. Iltimos, kelajakdagi vaqtni kiriting.",
        };
      }

      const reminder = await Reminder.create({
        message,
        scheduledAtUTC: parsed.date,
        scheduledAtTashkent: parsed.display,
        targetUserId,
        targetUsername,
        createdByUserId: targetUserId,
        createdByUsername: targetUsername,
        status: "pending",
      });

      this.log.info(`Reminder created: "${message}" at ${parsed.display} for user ${targetUserId}`);

      return {
        success: true,
        data: {
          reminderId: reminder._id,
          message,
          scheduledAt: parsed.display,
          scheduledAtUTC: parsed.date.toISOString(),
          status: "pending",
          note: "Eslatma muvaffaqiyatli qo'yildi. Belgilangan vaqtda Telegram orqali yuboriladi.",
        },
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }

  async executeTask(task: ITask): Promise<AgentToolResult> {
    this.log.info(`Executing task: ${task.title}`);
    await this.updateTaskStatus(task._id, "running");

    try {
      const input = task.input || {};
      const action = input.action as string;
      let result: AgentToolResult;

      switch (action) {
        case "send_notification":
          result = await this.sendNotification(
            input.title as string,
            input.message as string,
            (input.type as "info" | "warning" | "error" | "success") || "info",
            input.targetUserId as number
          );
          break;
        case "get_notifications":
          result = await this.getNotifications(input.targetUserId as number, input.limit as number);
          break;
        case "get_unread_count":
          result = await this.getUnreadCount(input.targetUserId as number);
          break;
        case "mark_read":
          result = await this.markAsRead(input.notificationId as string);
          break;
        default:
          result = await this.getNotifications(undefined, 10);
      }

      if (result.success) {
        await this.updateTaskStatus(task._id, "completed", result.data as Record<string, unknown>);
      } else {
        await this.updateTaskStatus(task._id, "failed", undefined, result.error);
      }

      return result;
    } catch (error) {
      await this.updateTaskStatus(task._id, "failed", undefined, (error as Error).message);
      return { success: false, error: (error as Error).message };
    }
  }

  private async sendNotification(title: string, message: string, type: "info" | "warning" | "error" | "success" = "info", targetUserId?: number): Promise<AgentToolResult> {
    try {
      const notification = await Notification.create({ title, message, type, targetUserId });
      return { success: true, data: notification };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }

  private async getNotifications(targetUserId?: number, limit: number = 20): Promise<AgentToolResult> {
    try {
      const query: Record<string, unknown> = {};
      if (targetUserId) query.targetUserId = targetUserId;
      const notifications = await Notification.find(query).sort({ createdAt: -1 }).limit(limit);
      return { success: true, data: notifications };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }

  private async getUnreadCount(targetUserId?: number): Promise<AgentToolResult> {
    try {
      const query: Record<string, unknown> = { read: false };
      if (targetUserId) query.targetUserId = targetUserId;
      const count = await Notification.countDocuments(query);
      return { success: true, data: { count } };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }

  private async markAsRead(notificationId: string): Promise<AgentToolResult> {
    try {
      const notification = await Notification.findByIdAndUpdate(notificationId, { read: true }, { new: true });
      if (!notification) return { success: false, error: "Notification not found" };
      return { success: true, data: notification };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  }

  formatTelegramMessage(result: AgentToolResult): string {
    if (!result.success) {
      return `${this.header()}\nXatolik: ${result.error}`;
    }
    return `${this.header()}\nXabar yuborildi / qayta ishlandi.`;
  }
}

export const notificationAgent = new NotificationAgent();
