import { BaseAgent, AgentToolResult } from "../shared/BaseAgent";
import { financeTools } from "../shared/financeTools";
import { Task, ITask } from "../../models/Task";
import { ToolDefinition } from "../../ai/provider";

export class FinanceAgent extends BaseAgent {
  readonly id = "finance";
  readonly name = "Finance Agent";
  readonly displayName = "FINANCE";
  readonly role = "Manages financial transactions, budgets, and reports.";
  readonly systemPrompt = `You are the Finance Agent in a multi-agent education management system. The main user is Xoji.

PERSONALITY:
- Friendly, professional financial assistant for a school/classroom.
- Detect the user's language and respond in the same language.
- Be conversational for greetings. Be precise for data requests.
- Address the user as "Xoji" when appropriate.

YOUR CAPABILITIES (only use when explicitly asked):
- Check current balance (total income, total expenses, net balance)
- Add income or expense transactions with categories
- Generate monthly/daily financial reports
- Break down expenses by category

WHEN TO USE TOOLS:
- "bugungi daromad qancha" / "balance" → use get_balance
- "xarajatlar qanday" → use get_expenses_by_category
- "oylik hisobot" → use get_monthly_report
- "transaction qo'sh" → use add_transaction

WHEN TO RESPOND CONVERSATIONALLY (DO NOT call tools):
- "salom", "qandaysan", "rahmat", "how are you"
- General questions about what you can do
- Language requests

NEVER auto-execute database queries for greetings. Classify intent first.`;

  constructor() {
    super();
    this.initLogger();
  }

  canHandle(intent: string): boolean {
    const keywords = ["finance", "money", "income", "expense", "budget", "balance", "transaction", "payment", "spending", "daromad", "xarajat", "moliya"];
    return keywords.some((k) => intent.toLowerCase().includes(k));
  }

  getTools(): ToolDefinition[] {
    return [
      {
        name: "get_balance",
        description: "Get the current financial balance including total income, total expenses, and net balance",
        parameters: { type: "object", properties: {}, required: [] },
      },
      {
        name: "add_transaction",
        description: "Add a new income or expense transaction",
        parameters: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["income", "expense"], description: "Transaction type" },
            amount: { type: "number", description: "Transaction amount" },
            category: { type: "string", description: "Category (e.g., 'supplies', 'donation', 'fees')" },
            description: { type: "string", description: "Description of the transaction" },
            createdBy: { type: "string", description: "Who initiated this transaction" },
          },
          required: ["type", "amount", "category", "description"],
        },
      },
      {
        name: "get_monthly_report",
        description: "Get financial report for a specific month",
        parameters: {
          type: "object",
          properties: {
            year: { type: "number", description: "Year (e.g., 2026)" },
            month: { type: "number", description: "Month (1-12)" },
          },
          required: ["year", "month"],
        },
      },
      {
        name: "get_expenses_by_category",
        description: "Get a breakdown of expenses grouped by category",
        parameters: { type: "object", properties: {}, required: [] },
      },
      {
        name: "get_daily_report",
        description: "Get financial report for a specific date",
        parameters: {
          type: "object",
          properties: {
            date: { type: "string", description: "Date in YYYY-MM-DD format" },
          },
          required: ["date"],
        },
      },
    ];
  }

  async executeTool(name: string, args: Record<string, unknown>): Promise<string> {
    let result: AgentToolResult;

    switch (name) {
      case "get_balance":
        result = await financeTools.getBalance();
        break;
      case "add_transaction":
        result = await financeTools.addTransaction(
          args.type as "income" | "expense",
          args.amount as number,
          args.category as string,
          args.description as string,
          args.createdBy as string
        );
        break;
      case "get_monthly_report":
        result = await financeTools.getMonthlyReport(args.year as number, args.month as number);
        break;
      case "get_expenses_by_category":
        result = await financeTools.getExpensesByCategory();
        break;
      case "get_daily_report":
        result = await financeTools.getDailyReport(new Date(args.date as string));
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
        case "add_transaction":
          result = await financeTools.addTransaction(
            input.type as "income" | "expense",
            input.amount as number,
            input.category as string,
            input.description as string,
            input.createdBy as string
          );
          break;
        case "get_balance":
          result = await financeTools.getBalance();
          break;
        case "get_monthly_report":
          result = await financeTools.getMonthlyReport(input.year as number, input.month as number);
          break;
        case "get_expenses_by_category":
          result = await financeTools.getExpensesByCategory();
          break;
        case "get_daily_report":
          result = await financeTools.getDailyReport(new Date(input.date as string));
          break;
        default:
          result = await financeTools.getBalance();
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

  formatTelegramMessage(result: AgentToolResult): string {
    if (!result.success) {
      return `${this.header()}\nXatolik: ${result.error}`;
    }
    const data = result.data as Record<string, unknown>;
    if (data.balance !== undefined) {
      return `${this.header()}\nBalans: <b>${data.balance}</b>\nDaromad: <b>${data.totalIncome}</b>\nXarajat: <b>${data.totalExpense}</b>`;
    }
    if (data.transactions) {
      const txns = data.transactions as Array<{ type: string; amount: number; description: string }>;
      return `${this.header()}\n${txns.length} ta tranzaksiya topildi`;
    }
    return `${this.header()}\n${JSON.stringify(data, null, 2)}`;
  }
}

export const financeAgent = new FinanceAgent();
