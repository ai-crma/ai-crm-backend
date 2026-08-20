import { BaseAgent, AgentToolResult } from "./shared/BaseAgent";
import { managerAgent } from "./manager";
import { financeAgentInstance } from "./finance";
import { attendanceAgentInstance } from "./attendance";
import { ratingAgentInstance } from "./rating";
import { educationAgentInstance } from "./education";
import { notificationAgentInstance } from "./notification";
import { Task, ITask } from "../models/Task";
import { createLogger } from "../config/logger";
import { routeMessage, classifyIntent } from "./router";

export { managerAgent } from "./manager";
export { routeMessage, classifyIntent } from "./router";
export type { AgentId } from "./router";

const log = createLogger("AGENTS");

const agents: Map<string, BaseAgent> = new Map();

export function registerAgents(): void {
  const agentList: BaseAgent[] = [
    managerAgent,
    financeAgentInstance,
    attendanceAgentInstance,
    ratingAgentInstance,
    educationAgentInstance,
    notificationAgentInstance,
  ];

  for (const agent of agentList) {
    agents.set(agent.id, agent);
    log.info(`Registered agent: ${agent.displayName} (${agent.id})`);
  }
}

export function getAgent(id: string): BaseAgent | undefined {
  return agents.get(id);
}

export function getAllAgents(): BaseAgent[] {
  return Array.from(agents.values());
}

export function getAgentByMention(mention: string): BaseAgent | undefined {
  const clean = mention.replace("@", "").toLowerCase();
  return agents.get(clean);
}

export async function processMessage(
  mentions: string[],
  message: string,
  userId: number,
  senderName?: string,
  username?: string
): Promise<string[]> {
  const responses: string[] = [];

  if (mentions.length === 0) {
    const response = await routeMessage(message, userId, username, senderName);
    responses.push(response);
    return responses;
  }

  for (const mention of mentions) {
    const agent = getAgentByMention(mention);
    if (!agent) {
      responses.push(`Unknown agent: @${mention}`);
      continue;
    }

    try {
      const response = await agent.handleMessage(message, userId, username, senderName);
      responses.push(response);
    } catch (error) {
      log.error(`[${mention}] Error processing message`, error);
      const LINE = "━━━━━━━━━━━━━━━━━━━━";
      const errorMessages: Record<string, string> = {
        manager: "Xoji, boshqaruv tizimida xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
        finance: "Xoji, moliyaviy operatsiyani bajarishda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
        attendance: "Xoji, davomat ma'lumotini qayta ishlashda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
        rating: "Xoji, reyting ma'lumotini olishda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
        education: "Xoji, ta'lim ma'lumotini qayta ishlashda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
        notification: "Xabar yuborishda xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
      };
      const msg = errorMessages[agent.id] || "Xoji, bu sohada xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.";
      responses.push(`<b>${agent.displayName}</b>\n${LINE}\n${msg}`);
    }
  }

  return responses;
}

export async function dispatchTask(task: ITask): Promise<AgentToolResult> {
  const agent = agents.get(task.assignedAgent);
  if (!agent) {
    log.error(`No agent found: ${task.assignedAgent}`);
    return { success: false, error: `Agent '${task.assignedAgent}' not found` };
  }
  log.info(`Dispatching task "${task.title}" to ${agent.name}`);
  return agent.executeTask(task);
}

export async function processMention(
  mentions: string[],
  command: string,
  senderName: string,
  extra?: Record<string, unknown>
): Promise<string[]> {
  const responses: string[] = [];

  for (const mention of mentions) {
    const agent = getAgentByMention(mention);
    if (!agent) {
      responses.push(`Unknown agent: ${mention}`);
      continue;
    }

    const task = await Task.create({
      title: `Process command from ${senderName}`,
      description: command,
      createdBy: "telegram",
      assignedAgent: agent.id,
      input: { command, senderName, ...extra },
      status: "pending",
    });

    const result = await agent.executeTask(task);
    responses.push(agent.formatTelegramMessage(result));
  }

  return responses;
}

export async function executeSubtasks(parentTaskId: string): Promise<Record<string, AgentToolResult>> {
  const subtasks = await Task.find({ parentTaskId, status: "pending" });
  const results: Record<string, AgentToolResult> = {};

  for (const subtask of subtasks) {
    const agent = agents.get(subtask.assignedAgent);
    if (agent) {
      results[subtask.assignedAgent] = await agent.executeTask(subtask);
    }
  }

  return results;
}
