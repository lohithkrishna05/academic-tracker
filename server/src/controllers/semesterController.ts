import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { Semester } from '../models/Semester';
import { Course } from '../models/Course';
import { Assignment } from '../models/Assignment';
import { Attendance } from '../models/Attendance';
import {
  compareSemesters,
  getArchivedSemesterAnalytics,
} from '../services/semesterAnalyticsService';

export const getArchivedAnalytics = asyncHandler(async (req: AuthRequest, res: Response) => {
  const snapshots = await getArchivedSemesterAnalytics(req.user!._id);
  res.json({ success: true, data: { archivedSemesters: snapshots } });
});

export const compareSemestersHandler = asyncHandler(async (req: AuthRequest, res: Response) => {
  const idA = String(req.query.a || '');
  const idB = String(req.query.b || '');
  if (!idA || !idB) {
    throw new AppError('Query params a and b are required', 400);
  }
  const comparison = await compareSemesters(req.user!._id, idA, idB);
  if (!comparison) throw new AppError('One or both semesters not found', 404);
  res.json({ success: true, data: comparison });
});

export const listSemesters = asyncHandler(async (req: AuthRequest, res: Response) => {
  const includeArchived = req.query.includeArchived === 'true';
  const filter: Record<string, unknown> = { user: req.user!._id };
  if (!includeArchived) filter.isArchived = false;

  const semesters = await Semester.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, data: { semesters } });
});

export const getSemester = asyncHandler(async (req: AuthRequest, res: Response) => {
  const semester = await Semester.findOne({ _id: req.params.id, user: req.user!._id });
  if (!semester) throw new AppError('Semester not found', 404);

  const courses = await Course.find({ semester: semester._id, user: req.user!._id }).sort({
    name: 1,
  });

  const courseIds = courses.map((c) => c._id);
  const [assignmentTotal, assignmentDone, attendanceDocs] = await Promise.all([
    Assignment.countDocuments({ user: req.user!._id, course: { $in: courseIds } }),
    Assignment.countDocuments({
      user: req.user!._id,
      course: { $in: courseIds },
      status: { $in: ['submitted', 'graded'] },
    }),
    Attendance.find({ user: req.user!._id, course: { $in: courseIds } }),
  ]);

  let attended = 0;
  let total = 0;
  attendanceDocs.forEach((a) => {
    attended += a.classesAttended;
    total += a.totalClasses;
  });

  res.json({
    success: true,
    data: {
      semester,
      courses,
      stats: {
        courseCount: courses.length,
        assignmentCompletion: assignmentTotal
          ? Math.round((assignmentDone / assignmentTotal) * 100)
          : 0,
        attendancePercent: total ? Math.round((attended / total) * 1000) / 10 : 0,
      },
    },
  });
});

export const createSemester = asyncHandler(async (req: AuthRequest, res: Response) => {
  const semester = await Semester.create({
    ...req.body,
    user: req.user!._id,
  });
  res.status(201).json({ success: true, data: { semester } });
});

export const updateSemester = asyncHandler(async (req: AuthRequest, res: Response) => {
  const semester = await Semester.findOneAndUpdate(
    { _id: req.params.id, user: req.user!._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!semester) throw new AppError('Semester not found', 404);
  res.json({ success: true, data: { semester } });
});

export const archiveSemester = asyncHandler(async (req: AuthRequest, res: Response) => {
  const semester = await Semester.findOneAndUpdate(
    { _id: req.params.id, user: req.user!._id },
    { isArchived: true },
    { new: true }
  );
  if (!semester) throw new AppError('Semester not found', 404);
  res.json({ success: true, message: 'Semester archived', data: { semester } });
});

export const unarchiveSemester = asyncHandler(async (req: AuthRequest, res: Response) => {
  const semester = await Semester.findOneAndUpdate(
    { _id: req.params.id, user: req.user!._id },
    { isArchived: false },
    { new: true }
  );
  if (!semester) throw new AppError('Semester not found', 404);
  res.json({ success: true, message: 'Semester restored', data: { semester } });
});

export const deleteSemester = asyncHandler(async (req: AuthRequest, res: Response) => {
  const semester = await Semester.findOneAndDelete({ _id: req.params.id, user: req.user!._id });
  if (!semester) throw new AppError('Semester not found', 404);

  const courses = await Course.find({ semester: semester._id, user: req.user!._id });
  const courseIds = courses.map((c) => c._id);
  await Promise.all([
    Course.deleteMany({ semester: semester._id, user: req.user!._id }),
    Assignment.deleteMany({ course: { $in: courseIds }, user: req.user!._id }),
    Attendance.deleteMany({ course: { $in: courseIds }, user: req.user!._id }),
  ]);

  res.json({ success: true, message: 'Semester deleted' });
});
