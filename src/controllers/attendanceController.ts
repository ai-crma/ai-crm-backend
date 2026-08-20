import { Request, Response } from "express";
import { Attendance, IAttendance } from "../models/Attendance";
import { Student } from "../models/Student";
import { NotFoundError } from "../utils/errors";
import { parsePagination, buildSortObject, buildPaginationMeta } from "../utils/pagination";

export async function getAttendance(req: Request, res: Response): Promise<void> {
  const { page, limit, sort, order } = parsePagination(req.query as Record<string, unknown>);
  const skip = (page - 1) * limit;
  const sortObj = buildSortObject(sort, order);

  const filter: Record<string, unknown> = {};
  if (req.query.studentId) filter.studentId = req.query.studentId;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) {
    const date = new Date(req.query.date as string);
    const nextDay = new Date(date);
    nextDay.setDate(nextDay.getDate() + 1);
    filter.date = { $gte: date, $lt: nextDay };
  }

  const [records, total] = await Promise.all([
    Attendance.find(filter).sort(sortObj).skip(skip).limit(limit).populate("studentId", "name username groupId"),
    Attendance.countDocuments(filter),
  ]);

  res.json({
    records,
    pagination: buildPaginationMeta(total, page, limit),
  });
}

export async function markAttendance(req: Request, res: Response): Promise<void> {
  const { studentId, date, status, lessonId, markedBy, note } = req.body;

  const record = await Attendance.findOneAndUpdate(
    { studentId, date: new Date(date) },
    { status, lessonId, markedBy, note },
    { upsert: true, new: true }
  );

  const student = await Student.findById(studentId);
  if (student) {
    const allRecords = await Attendance.find({ studentId });
    student.attendanceStats = { total: allRecords.length, present: 0, absent: 0, late: 0, excused: 0 };
    for (const r of allRecords) {
      student.attendanceStats[r.status]++;
    }
    await student.save();
  }

  res.status(201).json({ record });
}

export async function getAttendanceReport(req: Request, res: Response): Promise<void> {
  const { startDate, endDate } = req.query;

  const start = startDate ? new Date(startDate as string) : new Date(new Date().setDate(new Date().getDate() - 30));
  const end = endDate ? new Date(endDate as string) : new Date();

  const records = await Attendance.find({
    date: { $gte: start, $lte: end },
  }).populate("studentId", "name username groupId");

  const byStudent = new Map<string, { name: string; present: number; absent: number; late: number; excused: number; total: number }>();

  for (const record of records) {
    const sid = record.studentId.toString();
    if (!byStudent.has(sid)) {
      const student = record.studentId as unknown as { name: string; username?: string };
      byStudent.set(sid, { name: student.name, present: 0, absent: 0, late: 0, excused: 0, total: 0 });
    }
    const stats = byStudent.get(sid)!;
    stats[record.status]++;
    stats.total++;
  }

  const report = Array.from(byStudent.values()).map((s) => ({
    ...s,
    percentage: s.total > 0 ? ((s.present / s.total) * 100).toFixed(1) + "%" : "N/A",
  }));

  res.json({ report, period: { startDate: start, endDate: end } });
}
