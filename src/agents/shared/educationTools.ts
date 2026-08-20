import { Student } from "../../models/Student";
import { Attendance } from "../../models/Attendance";
import { CoinTransaction } from "../../models/CoinTransaction";
import { AgentToolResult } from "../shared/BaseAgent";

export const educationTools = {
  async getStudentScores(studentId: string): Promise<AgentToolResult> {
    try {
      const student = await Student.findById(studentId).select("name username scores groupId");
      if (!student) return { success: false, error: "Student not found" };
      return { success: true, data: { name: student.name, scores: student.scores } };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getStudentProgress(studentId: string): Promise<AgentToolResult> {
    try {
      const student = await Student.findById(studentId);
      if (!student) return { success: false, error: "Student not found" };

      const attendanceRate =
        student.attendanceStats.total > 0
          ? ((student.attendanceStats.present / student.attendanceStats.total) * 100).toFixed(1) + "%"
          : "N/A";

      const recentTransactions = await CoinTransaction.find({ studentId: student._id })
        .sort({ createdAt: -1 })
        .limit(10);

      const scoresObj = student.scores as Record<string, number>;
      const avgScore = Object.keys(scoresObj).length > 0
        ? Object.values(scoresObj).reduce((a, b) => a + b, 0) / Object.keys(scoresObj).length
        : 0;

      return {
        success: true,
        data: {
          name: student.name,
          coins: student.coins,
          attendanceRate,
          avgScore: avgScore.toFixed(1),
          scores: scoresObj,
          recentActivity: recentTransactions.length,
        },
      };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async getWeakTopics(threshold: number = 60): Promise<AgentToolResult> {
    try {
      const students = await Student.find({ status: "active" });
      const topicStats: Record<string, { total: number; count: number; lowStudents: string[] }> = {};

      for (const student of students) {
        const scores = student.scores as Record<string, number>;
        for (const [topic, score] of Object.entries(scores)) {
          if (!topicStats[topic]) topicStats[topic] = { total: 0, count: 0, lowStudents: [] };
          topicStats[topic].total += score;
          topicStats[topic].count++;
          if (score < threshold) {
            topicStats[topic].lowStudents.push(student.name);
          }
        }
      }

      const weakTopics = Object.entries(topicStats)
        .map(([topic, stats]) => ({
          topic,
          avgScore: (stats.total / stats.count).toFixed(1),
          studentCount: stats.count,
          weakStudentCount: stats.lowStudents.length,
          weakStudents: stats.lowStudents,
        }))
        .filter((t) => parseFloat(t.avgScore) < threshold)
        .sort((a, b) => parseFloat(a.avgScore) - parseFloat(b.avgScore));

      return { success: true, data: weakTopics };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },

  async analyzePerformance(): Promise<AgentToolResult> {
    try {
      const students = await Student.find({ status: "active" });
      const analysis = students.map((s) => {
        const scores = s.scores as Record<string, number>;
        const scoreValues = Object.values(scores);
        const avg = scoreValues.length > 0 ? scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length : 0;
        const attendanceRate = s.attendanceStats.total > 0
          ? (s.attendanceStats.present / s.attendanceStats.total) * 100
          : 0;

        let rating: string;
        if (avg >= 90 && attendanceRate >= 90) rating = "Excellent";
        else if (avg >= 75 && attendanceRate >= 75) rating = "Good";
        else if (avg >= 60 && attendanceRate >= 60) rating = "Average";
        else rating = "Needs Improvement";

        return {
          name: s.name,
          username: s.username,
          groupId: s.groupId,
          avgScore: avg.toFixed(1),
          attendanceRate: attendanceRate.toFixed(1) + "%",
          coins: s.coins,
          rating,
        };
      });

      return { success: true, data: analysis };
    } catch (error) {
      return { success: false, error: (error as Error).message };
    }
  },
};
