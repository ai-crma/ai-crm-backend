import { Request, Response } from "express";
import { CoinTransaction } from "../models/CoinTransaction";
import { Student } from "../models/Student";
import { parsePagination, buildSortObject, buildPaginationMeta } from "../utils/pagination";

export async function getCoins(req: Request, res: Response): Promise<void> {
  const { page, limit, sort, order } = parsePagination(req.query as Record<string, unknown>);
  const skip = (page - 1) * limit;
  const sortObj = buildSortObject(sort, order);

  const filter: Record<string, unknown> = {};
  if (req.query.studentId) filter.studentId = req.query.studentId;
  if (req.query.type) filter.type = req.query.type;

  const [transactions, total] = await Promise.all([
    CoinTransaction.find(filter).sort(sortObj).skip(skip).limit(limit).populate("studentId", "name username"),
    CoinTransaction.countDocuments(filter),
  ]);

  res.json({
    transactions,
    pagination: buildPaginationMeta(total, page, limit),
  });
}

export async function addCoins(req: Request, res: Response): Promise<void> {
  const { studentId, amount, reason, type } = req.body;

  const student = await Student.findById(studentId);
  if (!student) {
    res.status(404).json({ error: "Student not found" });
    return;
  }

  student.coins += amount;
  if (student.coins < 0) student.coins = 0;
  await student.save();

  const transaction = await CoinTransaction.create({
    studentId,
    amount,
    reason,
    type: type || "adjustment",
    createdBy: req.body.createdBy || "system",
  });

  res.status(201).json({ transaction, newBalance: student.coins });
}

export async function getRanking(req: Request, res: Response): Promise<void> {
  const limit = parseInt(req.query.limit as string) || 20;
  const students = await Student.find({ status: "active" })
    .sort({ coins: -1 })
    .limit(limit)
    .select("name username coins groupId");

  const ranking = students.map((s, i) => ({
    rank: i + 1,
    name: s.name,
    username: s.username,
    coins: s.coins,
    groupId: s.groupId,
  }));

  res.json({ ranking });
}
