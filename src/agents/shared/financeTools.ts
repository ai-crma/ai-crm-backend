import { FinanceTransaction } from "../../models/FinanceTransaction";
import { AgentToolResult } from "../shared/BaseAgent";

export const financeTools = {
  async addTransaction(type: "income" | "expense", amount: number, category: string, description: string, createdBy?: string): Promise<AgentToolResult> {
    try {
      const transaction = await FinanceTransaction.create({ type, amount, category, description, createdBy, date: new Date() });
      return { success: true, data: transaction };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getBalance(): Promise<AgentToolResult> {
    try {
      const incomeAgg = await FinanceTransaction.aggregate([
        { $match: { type: "income" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]);
      const expenseAgg = await FinanceTransaction.aggregate([
        { $match: { type: "expense" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]);

      const totalIncome = incomeAgg[0]?.total || 0;
      const totalExpense = expenseAgg[0]?.total || 0;

      return { success: true, data: { totalIncome, totalExpense, balance: totalIncome - totalExpense } };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getMonthlyReport(year: number, month: number): Promise<AgentToolResult> {
    try {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59, 999);

      const transactions = await FinanceTransaction.find({
        date: { $gte: startDate, $lte: endDate },
      }).sort({ date: -1 });

      const income = transactions.filter((t) => t.type === "income");
      const expenses = transactions.filter((t) => t.type === "expense");

      return {
        success: true,
        data: {
          period: `${year}-${String(month).padStart(2, "0")}`,
          totalIncome: income.reduce((sum, t) => sum + t.amount, 0),
          totalExpenses: expenses.reduce((sum, t) => sum + t.amount, 0),
          incomeCount: income.length,
          expenseCount: expenses.length,
          transactions,
        },
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getExpensesByCategory(): Promise<AgentToolResult> {
    try {
      const result = await FinanceTransaction.aggregate([
        { $match: { type: "expense" } },
        { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
      ]);

      return { success: true, data: result.map((r) => ({ category: r._id, total: r.total, count: r.count })) };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getDailyReport(date: Date): Promise<AgentToolResult> {
    try {
      const startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);

      const transactions = await FinanceTransaction.find({
        date: { $gte: startDate, $lte: endDate },
      }).sort({ date: -1 });

      const income = transactions.filter((t) => t.type === "income");
      const expenses = transactions.filter((t) => t.type === "expense");

      return {
        success: true,
        data: {
          date: startDate.toISOString().split("T")[0],
          totalIncome: income.reduce((sum, t) => sum + t.amount, 0),
          totalExpenses: expenses.reduce((sum, t) => sum + t.amount, 0),
          transactions,
        },
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },
};
