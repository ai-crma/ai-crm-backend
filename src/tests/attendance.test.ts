import mongoose from "mongoose";
import { Student } from "../models/Student";
import { Attendance } from "../models/Attendance";

describe("Attendance", () => {
  let studentId: mongoose.Types.ObjectId;

  beforeEach(async () => {
    const student = await Student.create({
      name: "Test Student",
      telegramUserId: 111111,
      groupId: "test-group",
    });
    studentId = student._id;
  });

  it("should mark attendance", async () => {
    const record = await Attendance.create({
      studentId,
      date: new Date(),
      status: "present",
      markedBy: "admin",
    });

    expect(record.status).toBe("present");
    expect(record.studentId.toString()).toBe(studentId.toString());
  });

  it("should prevent duplicate attendance for same day", async () => {
    const date = new Date();
    await Attendance.create({ studentId, date, status: "present" });

    await expect(
      Attendance.create({ studentId, date, status: "absent" })
    ).rejects.toThrow();
  });

  it("should calculate attendance stats", async () => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    await Attendance.create({ studentId, date: today, status: "present" });
    await Attendance.create({ studentId, date: yesterday, status: "absent" });

    const records = await Attendance.find({ studentId });
    const stats = { present: 0, absent: 0, late: 0, excused: 0 };
    records.forEach((r) => { stats[r.status]++; });

    expect(stats.present).toBe(1);
    expect(stats.absent).toBe(1);
  });

  it("should support all status types", async () => {
    const statuses = ["present", "absent", "late", "excused"] as const;
    const baseDate = new Date();

    for (let i = 0; i < statuses.length; i++) {
      const date = new Date(baseDate);
      date.setDate(date.getDate() - i);
      await Attendance.create({ studentId, date, status: statuses[i] });
    }

    const records = await Attendance.find({ studentId });
    expect(records.length).toBe(4);
  });
});
