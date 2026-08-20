import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import { Student } from "../models/Student";
import { Attendance } from "../models/Attendance";
import { CoinTransaction } from "../models/CoinTransaction";
import { FinanceTransaction } from "../models/FinanceTransaction";
import { Task } from "../models/Task";
import { Activity } from "../models/Activity";
import { Notification } from "../models/Notification";
import { getAllAgents } from "../agents";

export async function getOverview(_req: AuthRequest, res: Response): Promise<void> {
  const [studentCount, todayAttendance, recentTasks, recentActivities, unreadNotifications] = await Promise.all([
    Student.countDocuments({ status: "active" }),
    (async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      return Attendance.countDocuments({ date: { $gte: today, $lt: tomorrow } });
    })(),
    Task.countDocuments({ createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }),
    Activity.countDocuments({ createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }),
    Notification.countDocuments({ read: false }),
  ]);

  const totalCoins = await Student.aggregate([
    { $group: { _id: null, total: { $sum: "$coins" } } },
  ]);

  const financeAgg = await FinanceTransaction.aggregate([
    { $match: { date: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } },
    { $group: { _id: "$type", total: { $sum: "$amount" } } },
  ]);

  const income = financeAgg.find((f) => f._id === "income")?.total || 0;
  const expense = financeAgg.find((f) => f._id === "expense")?.total || 0;

  res.json({
    students: studentCount,
    todayAttendance,
    recentTasks,
    recentActivities,
    unreadNotifications,
    totalCoins: totalCoins[0]?.total || 0,
    finance: { income, expense, balance: income - expense },
  });
}

export async function getDashboardStudents(_req: AuthRequest, res: Response): Promise<void> {
  const students = await Student.find().sort({ coins: -1 }).limit(50);
  res.json({ students });
}

export async function getDashboardAttendance(_req: AuthRequest, res: Response): Promise<void> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const records = await Attendance.find({ date: { $gte: today, $lt: tomorrow } }).populate("studentId", "name username");
  const total = records.length;
  const present = records.filter((r) => r.status === "present").length;

  res.json({
    date: today.toISOString().split("T")[0],
    total,
    present,
    absent: records.filter((r) => r.status === "absent").length,
    late: records.filter((r) => r.status === "late").length,
    excused: records.filter((r) => r.status === "excused").length,
    percentage: total > 0 ? ((present / total) * 100).toFixed(1) + "%" : "N/A",
    records,
  });
}

export async function getDashboardRating(_req: AuthRequest, res: Response): Promise<void> {
  const topStudents = await Student.find({ status: "active" }).sort({ coins: -1 }).limit(10).select("name username coins groupId");
  const totalCoins = await Student.aggregate([{ $group: { _id: null, total: { $sum: "$coins" } } }]);
  res.json({ topStudents, totalCoins: totalCoins[0]?.total || 0 });
}

export async function getDashboardFinance(_req: AuthRequest, res: Response): Promise<void> {
  const balance = await FinanceTransaction.aggregate([
    { $group: { _id: "$type", total: { $sum: "$amount" } } },
  ]);
  const income = balance.find((b) => b._id === "income")?.total || 0;
  const expense = balance.find((b) => b._id === "expense")?.total || 0;
  const recentTransactions = await FinanceTransaction.find().sort({ date: -1 }).limit(10);

  res.json({ income, expense, balance: income - expense, recentTransactions });
}

export async function getDashboardTasks(_req: AuthRequest, res: Response): Promise<void> {
  const recentTasks = await Task.find().sort({ createdAt: -1 }).limit(20);
  const taskStats = await Task.aggregate([
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  res.json({ recentTasks, stats: taskStats });
}

export async function getDashboardAgents(_req: AuthRequest, res: Response): Promise<void> {
  const agents = getAllAgents().map((a) => ({
    id: a.id,
    name: a.name,
    role: a.role,
    displayName: a.displayName,
  }));
  res.json({ agents });
}

export async function getDashboardActivity(_req: AuthRequest, res: Response): Promise<void> {
  const activities = await Activity.find().sort({ createdAt: -1 }).limit(50);
  res.json({ activities });
}
