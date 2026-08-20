import mongoose, { Types } from "mongoose";
import { Task, ITask, TaskStatus } from "../../models/Task";
import { AgentMessage, IAgentMessage, AgentMessageType } from "../../models/AgentMessage";
import { Activity } from "../../models/Activity";
import { Notification, INotification } from "../../models/Notification";
import { ConversationHistory } from "../../models/ConversationHistory";
import { config } from "../../config";
import { getAIProvider, ToolDefinition } from "../../ai/provider";
import { createLogger } from "../../config/logger";

export interface AgentToolResult {
  success: boolean;
  data?: unknown;
  error?: string;
}

const MAX_HISTORY = 20;
const LINE = "━━━━━━━━━━━━━━━━━━━━";

export abstract class BaseAgent {
  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly displayName: string;
  abstract readonly role: string;
  abstract readonly systemPrompt: string;

  protected log!: ReturnType<typeof createLogger>;

  protected initLogger(): void {
    this.log = createLogger(this.id.toUpperCase());
  }

  abstract canHandle(intent: string): boolean;
  abstract executeTask(task: ITask): Promise<AgentToolResult>;

  getTools(): ToolDefinition[] {
    return [];
  }

  async executeTool(name: string, args: Record<string, unknown>): Promise<string> {
    return JSON.stringify({ error: `Tool '${name}' not implemented` });
  }

  protected header(): string {
    return `<b>${this.displayName}</b>\n${LINE}`;
  }

  protected getAgentErrorMessage(): string {
    const errors: Record<string, string> = {
      manager: "Xoji, hozir boshqaruv tizimida texnik muammo yuz berdi. Birozdan keyin qayta urinib ko'ring.",
      finance: "Xoji, moliyaviy ma'lumotlarni olishda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
      attendance: "Xoji, davomat ma'lumotlarini olishda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
      rating: "Xoji, reyting ma'lumotlarini olishda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
      education: "Xoji, ta'lim ma'lumotlarini olishda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
      notification: "Xoji, xabar yuborishda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
    };
    return errors[this.id] || "Xoji, hozir bu vazifani bajarishda texnik muammo yuz berdi. Birozdan keyin qayta urinib ko'ring.";
  }

  async handleMessage(
    message: string,
    userId: number,
    username?: string,
    senderName?: string
  ): Promise<string> {
    if (config.ai.enabled) {
      return this.handleWithAI(message, userId, username, senderName);
    }
    return this.handleWithoutAI(message, userId, username, senderName);
  }

  private async handleWithAI(
    message: string,
    userId: number,
    username?: string,
    senderName?: string
  ): Promise<string> {
    const history = await this.getConversationHistory(userId);
    const tools = this.getTools();

    try {
      const provider = getAIProvider();
      const response = await provider.continueWithToolResults(
        {
          systemPrompt: this.buildFullSystemPrompt(senderName),
          userMessage: message,
          tools: tools.length > 0 ? tools : undefined,
          conversationHistory: history,
          temperature: 0.7,
          maxTokens: 2000,
        },
        [],
        async (toolName: string, toolArgs: Record<string, unknown>) => {
          this.log.info(`Tool call: ${toolName}(${JSON.stringify(toolArgs).substring(0, 200)})`);
          try {
            if (!toolArgs.targetUserId) {
              toolArgs.targetUserId = userId;
            }
            const result = await this.executeTool(toolName, toolArgs);
            return result;
          } catch (error) {
            return JSON.stringify({ error: (error as Error).message });
          }
        }
      );

      const assistantMessage = response.content || "I received your message but have no response.";

      await this.saveConversationHistory(userId, username, message, assistantMessage);

      return `${this.header()}\n${assistantMessage}`;
    } catch (error) {
      this.log.error(`[${this.id}] AI handling failed`, error);
      return `${this.header()}\n${this.getAgentErrorMessage()}`;
    }
  }

  private async handleWithoutAI(
    message: string,
    userId: number,
    username?: string,
    senderName?: string
  ): Promise<string> {
    const lower = message.toLowerCase().trim();
    const greetings = ["salom", "hello", "hi", "hey", "assalomu", "qanday", "yaxshimisiz", "rahmat", "tashakkur"];
    const isGreeting = greetings.some((g) => lower.includes(g)) && lower.length < 50;

    if (isGreeting) {
      const name = senderName || "Xoji";
      const responses: Record<string, string> = {
        manager: `${this.header()}\nSalom, ${name}! Qalaysan? Sizga qanday yordam bera olaman?`,
        finance: `${this.header()}\nSalom, ${name}! Bugun moliyaviy ishlaringiz qanday ketayapti?`,
        rating: `${this.header()}\nSalom, ${name}! Reytinglar bo'yicha nima bilan yordam bera olaman?`,
        attendance: `${this.header()}\nSalom, ${name}! Davomat bo'yicha qanday savol bor?`,
        education: `${this.header()}\nSalom, ${name}! Ta'lim bo'yicha nima bilan yordam bera olaman?`,
        notification: `${this.header()}\nSalom, ${name}! Xabarlar bo'yicha nima kerak?`,
      };
      return responses[this.id] || `${this.header()}\nSalom! Qanday yordam bera olaman?`;
    }

    this.log.info(`[${this.id}] AI disabled, falling back to executeTask`);
    const task = await Task.create({
      title: `Message from ${senderName || userId}`,
      description: message,
      createdBy: "telegram",
      assignedAgent: this.id,
      input: { command: message, senderName: senderName || String(userId) },
      status: "pending",
    });
    const result = await this.executeTask(task);
    return this.formatTelegramMessage(result);
  }

  protected buildFullSystemPrompt(senderName?: string): string {
    return `${this.systemPrompt}

IDENTITY:
You are ${this.displayName}, a specialized AI agent in a multi-agent education management system.
Your role: ${this.role}

CRITICAL FORMATTING RULES:
- NEVER use emojis in your responses (no 👋, 📊, 💰, etc.)
- NEVER start with "Manager Agent:", "Finance Agent:", etc.
- The message header is already added by the system. Just write the response content.
- Keep responses concise and clean.
- Use plain text formatting. Bold important values using Telegram HTML <b> tags when appropriate.

LANGUAGE DETECTION:
- Detect the user's language from their message.
- If they write in Uzbek (salom, qanday, yaxshi, rahmat, etc.) → respond in Uzbek.
- If they write in English → respond in English.
- If they write in Russian → respond in Russian.
- NEVER respond in English when the user is speaking Uzbek.

CASUAL CONVERSATION vs TASK REQUESTS:
- CASUAL: "salom", "qandaysan", "rahmat", "how are you", "what can you do"
  → Respond conversationally. Do NOT call any tools. Do NOT query the database.
- TASK REQUEST: "bugungi daromad qancha", "kim darsga kelmadi", "show me the balance"
  → Use the appropriate tool to get real data from the database.
- When unsure, ask a clarifying question instead of executing a tool.

NEVER automatically execute database queries for every message.
Only call tools when the user explicitly asks for data.
A greeting is NEVER a database query request.

${senderName ? `The user's name is ${senderName}. Address them by name when appropriate.` : ""}`;
  }

  async getConversationHistory(userId: number): Promise<Array<{ role: "user" | "assistant"; content: string }>> {
    try {
      const doc = await ConversationHistory.findOne({ userId, agentId: this.id });
      if (!doc) return [];
      return doc.messages.map((m) => ({ role: m.role, content: m.content }));
    } catch {
      return [];
    }
  }

  async saveConversationHistory(userId: number, username: string | undefined, userMessage: string, assistantMessage: string): Promise<void> {
    try {
      const update: Record<string, unknown> = {
        $push: {
          messages: {
            $each: [
              { role: "user", content: userMessage, timestamp: new Date() },
              { role: "assistant", content: assistantMessage, timestamp: new Date() },
            ],
            $slice: -MAX_HISTORY * 2,
          },
        },
        $setOnInsert: { username },
      };
      await ConversationHistory.findOneAndUpdate(
        { userId, agentId: this.id },
        update,
        { upsert: true }
      );
    } catch (error) {
      this.log.error("Failed to save conversation history", error);
    }
  }

  async clearConversationHistory(userId: number): Promise<void> {
    try {
      await ConversationHistory.deleteOne({ userId, agentId: this.id });
    } catch (error) {
      this.log.error("Failed to clear conversation history", error);
    }
  }

  async communicate(
    fromAgent: string,
    toAgent: string,
    message: string,
    type: AgentMessageType,
    taskId?: Types.ObjectId,
    metadata?: Record<string, unknown>
  ): Promise<IAgentMessage> {
    const agentMessage = await AgentMessage.create({
      fromAgent,
      toAgent,
      message,
      type,
      taskId,
      metadata,
      timestamp: new Date(),
    });

    await Activity.create({
      action: "agent_communication",
      entity: "AgentMessage",
      entityId: agentMessage._id,
      agent: fromAgent,
      description: `${fromAgent} → ${toAgent}: ${message.substring(0, 100)}`,
      metadata: { type, taskId },
    });

    this.log.info(`[${fromAgent}] → [${toAgent}]: ${message.substring(0, 80)}`);
    return agentMessage;
  }

  async createTask(
    title: string,
    description: string,
    assignedAgent: string,
    createdBy: string,
    input?: Record<string, unknown>,
    parentTaskId?: Types.ObjectId,
    priority: ITask["priority"] = "medium"
  ): Promise<ITask> {
    const task = await Task.create({
      title,
      description,
      assignedAgent,
      createdBy,
      input,
      parentTaskId,
      priority,
      status: "pending",
    });

    await Activity.create({
      action: "task_created",
      entity: "Task",
      entityId: task._id,
      agent: createdBy,
      description: `Task created: ${title} → ${assignedAgent}`,
      metadata: { assignedAgent, priority },
    });

    this.log.info(`Task created: ${title} → ${assignedAgent}`);
    return task;
  }

  async updateTaskStatus(taskId: Types.ObjectId, status: TaskStatus, result?: Record<string, unknown>, error?: string): Promise<ITask | null> {
    const update: Record<string, unknown> = { status };
    if (result) update.result = result;
    if (error) update.error = error;
    if (status === "completed" || status === "failed") update.completedAt = new Date();

    const task = await Task.findByIdAndUpdate(taskId, update, { new: true });

    if (task) {
      const actionMap: Record<string, string> = {
        running: "task_started",
        completed: "task_completed",
        failed: "task_failed",
        cancelled: "task_cancelled",
      };
      await Activity.create({
        action: actionMap[status] || "task_updated",
        entity: "Task",
        entityId: task._id,
        agent: task.assignedAgent,
        description: `Task ${status}: ${task.title}`,
        metadata: { status, result: result ? "included" : undefined, error },
      });
    }

    return task;
  }

  async notify(title: string, message: string, type: INotification["type"] = "info", agent?: string, targetUserId?: number): Promise<void> {
    await Notification.create({ title, message, type, agent, targetUserId });
  }

  formatTelegramMessage(result: AgentToolResult): string {
    if (!result.success) {
      return `${this.header()}\nXatolik: ${result.error || "Noma'lum xatolik"}`;
    }
    return `${this.header()}\n${JSON.stringify(result.data, null, 2)}`;
  }
}
