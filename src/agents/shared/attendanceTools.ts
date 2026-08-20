import mongoose from "mongoose";
import { Attendance } from "../../models/Attendance";
import { Student } from "../../models/Student";
import { AgentToolResult } from "../shared/BaseAgent";

export const attendanceTools = {
  async getStudentAttendance(studentId: string, startDate?: Date, endDate?: Date): Promise<AgentToolResult> {
    try {
      const query: Record<string, unknown> = { studentId: new mongoose.Types.ObjectId(studentId) };
      if (startDate || endDate) {
        query.date = {};
        if (startDate) (query.date as Record<string, unknown>).$gte = startDate;
        if (endDate) (query.date as Record<string, unknown>).$lte = endDate;
      }
      const records = await Attendance.find(query).sort({ date: -1 });
      return { success: true, data: records };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getTodayAttendance(): Promise<AgentToolResult> {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const records = await Attendance.find({
        date: { $gte: today, $lt: tomorrow },
      }).populate("studentId", "name username groupId");

      const total = records.length;
      const present = records.filter((r) => r.status === "present").length;
      const absent = records.filter((r) => r.status === "absent").length;
      const late = records.filter((r) => r.status === "late").length;
      const excused = records.filter((r) => r.status === "excused").length;

      return {
        success: true,
        data: { total, present, absent, late, excused, percentage: total > 0 ? ((present / total) * 100).toFixed(1) + "%" : "N/A", records },
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getAttendanceReport(startDate: Date, endDate: Date): Promise<AgentToolResult> {
    try {
      const records = await Attendance.find({
        date: { $gte: startDate, $lte: endDate },
      }).populate("studentId", "name username groupId");

      const byStudent = new Map<string, { name: string; present: number; absent: number; late: number; excused: number; total: number }>();

      for (const record of records) {
        const studentId = record.studentId.toString();
        if (!byStudent.has(studentId)) {
          const student = record.studentId as unknown as { name: string; username?: string };
          byStudent.set(studentId, { name: student.name, present: 0, absent: 0, late: 0, excused: 0, total: 0 });
        }
        const stats = byStudent.get(studentId)!;
        stats[record.status]++;
        stats.total++;
      }

      const report = Array.from(byStudent.values()).map((s) => ({
        ...s,
        percentage: s.total > 0 ? ((s.present / s.total) * 100).toFixed(1) + "%" : "N/A",
      }));

      return { success: true, data: report };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async findLowAttendanceStudents(threshold: number = 75): Promise<AgentToolResult> {
    try {
      const students = await Student.find({ "attendanceStats.total": { $gt: 0 } });
      const lowAttendance = students
        .filter((s) => {
          const { present, total } = s.attendanceStats;
          return total > 0 && (present / total) * 100 < threshold;
        })
        .map((s) => ({
          name: s.name,
          username: s.username,
          groupId: s.groupId,
          present: s.attendanceStats.present,
          total: s.attendanceStats.total,
          percentage: ((s.attendanceStats.present / s.attendanceStats.total) * 100).toFixed(1) + "%",
        }));

      return { success: true, data: lowAttendance };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async markAttendance(studentId: string, date: Date, status: "present" | "absent" | "late" | "excused", markedBy?: string, note?: string): Promise<AgentToolResult> {
    try {
      const record = await Attendance.findOneAndUpdate(
        { studentId: new mongoose.Types.ObjectId(studentId), date },
        { status, markedBy, note },
        { upsert: true, new: true }
      );

      const student = await Student.findById(studentId);
      if (student) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const allRecords = await Attendance.find({ studentId: new mongoose.Types.ObjectId(studentId) });
        student.attendanceStats = { total: allRecords.length, present: 0, absent: 0, late: 0, excused: 0 };
        for (const r of allRecords) {
          student.attendanceStats[r.status]++;
        }
        await student.save();
      }

      return { success: true, data: record };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },
};
