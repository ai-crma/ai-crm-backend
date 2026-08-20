import mongoose from "mongoose";
import { CoinTransaction } from "../../models/CoinTransaction";
import { Student } from "../../models/Student";
import { AgentToolResult } from "../shared/BaseAgent";

export const ratingTools = {
  async getStudentCoins(studentId: string): Promise<AgentToolResult> {
    try {
      const student = await Student.findById(studentId).select("name username coins groupId");
      if (!student) return { success: false, error: "Student not found" };
      return { success: true, data: { name: student.name, username: student.username, coins: student.coins, groupId: student.groupId } };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async addCoins(studentId: string, amount: number, reason: string, createdBy?: string, type: "earned" | "spent" | "adjustment" = "earned"): Promise<AgentToolResult> {
    try {
      const student = await Student.findById(studentId);
      if (!student) return { success: false, error: "Student not found" };

      student.coins += amount;
      if (student.coins < 0) student.coins = 0;
      await student.save();

      const transaction = await CoinTransaction.create({
        studentId: new mongoose.Types.ObjectId(studentId),
        amount,
        reason,
        createdBy,
        type,
      });

      return { success: true, data: { transaction, newBalance: student.coins } };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getTopStudents(limit: number = 10, groupId?: string): Promise<AgentToolResult> {
    try {
      const query: Record<string, unknown> = { status: "active" };
      if (groupId) query.groupId = groupId;

      const students = await Student.find(query)
        .sort({ coins: -1 })
        .limit(limit)
        .select("name username coins groupId");

      return {
        success: true,
        data: students.map((s, i) => ({
          rank: i + 1,
          name: s.name,
          username: s.username,
          coins: s.coins,
          groupId: s.groupId,
        })),
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getCoinHistory(studentId: string, limit: number = 20): Promise<AgentToolResult> {
    try {
      const transactions = await CoinTransaction.find({ studentId: new mongoose.Types.ObjectId(studentId) })
        .sort({ createdAt: -1 })
        .limit(limit);
      return { success: true, data: transactions };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getLowestStudents(limit: number = 10): Promise<AgentToolResult> {
    try {
      const students = await Student.find({ status: "active" })
        .sort({ coins: 1 })
        .limit(limit)
        .select("name username coins groupId");

      return {
        success: true,
        data: students.map((s, i) => ({
          rank: i + 1,
          name: s.name,
          username: s.username,
          coins: s.coins,
          groupId: s.groupId,
        })),
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },
};
