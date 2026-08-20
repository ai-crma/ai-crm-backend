import { Request, Response } from "express";
import { FinanceTransaction } from "../models/FinanceTransaction";
import { parsePagination, buildSortObject, buildPaginationMeta } from "../utils/pagination";

export async function getFinance(req: Request, res: Response): Promise<void> {
  const { page, limit, sort, order } = parsePagination(req.query as Record<string, unknown>);
  const skip = (page - 1) * limit;
  const sortObj = buildSortObject(sort, order);

  const filter: Record<string, unknown> = {};
  if (req.query.type) filter.type = req.query.type;
  if (req.query.category) filter.category = req.query.category;

  const [transactions, total] = await Promise.all([
    FinanceTransaction.find(filter).sort(sortObj).skip(skip).limit(limit),
    FinanceTransaction.countDocuments(filter),
  ]);

  res.json({
    transactions,
    pagination: buildPaginationMeta(total, page, limit),
  });
}

export async function addFinanceTransaction(req: Request, res: Response): Promise<void> {
  const transaction = await FinanceTransaction.create(req.body);
  res.status(201).json({ transaction });
}

export async function getFinanceReport(req: Request, res: Response): Promise<void> {
  const { startDate, endDate } = req.query;

  const start = startDate ? new Date(startDate as string) : new Date(new Date().setDate(0));
  const end = endDate ? new Date(endDate as string) : new Date();

  const transactions = await FinanceTransaction.find({
    date: { $gte: start, $lte: end },
  }).sort({ date: -1 });

  const income = transactions.filter((t) => t.type === "income");
  const expenses = transactions.filter((t) => t.type === "expense");

  const totalIncome = income.reduce((sum, t) => sum + t.amount, 0);
  const totalExpenses = expenses.reduce((sum, t) => sum + t.amount, 0);

  const byCategory = await FinanceTransaction.aggregate([
    { $match: { type: "expense", date: { $gte: start, $lte: end } } },
    { $group: { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);

  res.json({
    period: { startDate: start, endDate: end },
    totalIncome,
    totalExpenses,
    balance: totalIncome - totalExpenses,
    incomeCount: income.length,
    expenseCount: expenses.length,
    byCategory,
    transactions,
  });
}
