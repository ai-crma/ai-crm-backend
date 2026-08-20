import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth";
import { Student } from "../models/Student";
import { NotFoundError } from "../utils/errors";
import { parsePagination, buildSortObject, buildPaginationMeta } from "../utils/pagination";

export async function getStudents(req: Request, res: Response): Promise<void> {
  const { page, limit, sort, order } = parsePagination(req.query as Record<string, unknown>);
  const skip = (page - 1) * limit;
  const sortObj = buildSortObject(sort, order);

  const [students, total] = await Promise.all([
    Student.find().sort(sortObj).skip(skip).limit(limit),
    Student.countDocuments(),
  ]);

  res.json({
    students,
    pagination: buildPaginationMeta(total, page, limit),
  });
}

export async function getStudentById(req: Request, res: Response): Promise<void> {
  const student = await Student.findById(req.params.id);
  if (!student) throw new NotFoundError("Student");
  res.json({ student });
}

export async function createStudent(req: Request, res: Response): Promise<void> {
  const student = await Student.create(req.body);
  res.status(201).json({ student });
}

export async function updateStudent(req: Request, res: Response): Promise<void> {
  const student = await Student.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!student) throw new NotFoundError("Student");
  res.json({ student });
}

export async function deleteStudent(req: Request, res: Response): Promise<void> {
  const student = await Student.findByIdAndDelete(req.params.id);
  if (!student) throw new NotFoundError("Student");
  res.json({ message: "Student deleted" });
}
