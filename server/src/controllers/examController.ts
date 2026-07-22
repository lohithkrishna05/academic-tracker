import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { Exam } from '../models/Exam';
import { Course } from '../models/Course';

export const listExams = asyncHandler(async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { user: req.user!._id };
  if (req.query.courseId) filter.course = req.query.courseId;
  const exams = await Exam.find(filter)
    .populate('course', 'name code colorTag')
    .sort({ date: 1 });
  res.json({ success: true, data: { exams } });
});

export const createExam = asyncHandler(async (req: AuthRequest, res: Response) => {
  const course = await Course.findOne({ _id: req.body.course, user: req.user!._id });
  if (!course) throw new AppError('Course not found', 404);
  const exam = await Exam.create({ ...req.body, user: req.user!._id });
  res.status(201).json({ success: true, data: { exam } });
});

export const updateExam = asyncHandler(async (req: AuthRequest, res: Response) => {
  const exam = await Exam.findOneAndUpdate(
    { _id: req.params.id, user: req.user!._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!exam) throw new AppError('Exam not found', 404);
  res.json({ success: true, data: { exam } });
});

export const deleteExam = asyncHandler(async (req: AuthRequest, res: Response) => {
  const exam = await Exam.findOneAndDelete({ _id: req.params.id, user: req.user!._id });
  if (!exam) throw new AppError('Exam not found', 404);
  res.json({ success: true, message: 'Exam deleted' });
});
