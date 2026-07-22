import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { Attendance } from '../models/Attendance';
import { Course } from '../models/Course';

function courseIdParam(req: AuthRequest): string {
  const value = req.params.courseId;
  return Array.isArray(value) ? value[0] : value;
}

export const getAttendance = asyncHandler(async (req: AuthRequest, res: Response) => {
  const courseId = courseIdParam(req);
  const course = await Course.findOne({ _id: courseId, user: req.user!._id });
  if (!course) throw new AppError('Course not found', 404);

  let attendance = await Attendance.findOne({ course: courseId, user: req.user!._id });
  if (!attendance) {
    attendance = await Attendance.create({
      user: req.user!._id,
      course: courseId,
      classesAttended: 0,
      totalClasses: 0,
      targetPercent: 75,
      history: [],
    });
  }

  res.json({ success: true, data: { attendance } });
});

export const updateAttendance = asyncHandler(async (req: AuthRequest, res: Response) => {
  const courseId = courseIdParam(req);
  const course = await Course.findOne({ _id: courseId, user: req.user!._id });
  if (!course) throw new AppError('Course not found', 404);

  const attendance = await Attendance.findOneAndUpdate(
    { course: courseId, user: req.user!._id },
    {
      classesAttended: req.body.classesAttended,
      totalClasses: req.body.totalClasses,
      targetPercent: req.body.targetPercent,
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  res.json({ success: true, data: { attendance } });
});

export const addAttendanceEntry = asyncHandler(async (req: AuthRequest, res: Response) => {
  const courseId = courseIdParam(req);
  let attendance = await Attendance.findOne({ course: courseId, user: req.user!._id });
  if (!attendance) {
    const course = await Course.findOne({ _id: courseId, user: req.user!._id });
    if (!course) throw new AppError('Course not found', 404);
    attendance = await Attendance.create({
      user: req.user!._id,
      course: courseId,
      history: [],
    });
  }

  const { date, status, note } = req.body;
  attendance.history.push({ date: date ? new Date(date) : new Date(), status, note });
  attendance.totalClasses += 1;
  if (status === 'present' || status === 'late') {
    attendance.classesAttended += 1;
  }
  await attendance.save();

  res.status(201).json({ success: true, data: { attendance } });
});
