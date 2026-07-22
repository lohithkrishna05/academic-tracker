import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { Course } from '../models/Course';
import { Semester } from '../models/Semester';
import { Attendance } from '../models/Attendance';
import { Assignment } from '../models/Assignment';
import { Exam } from '../models/Exam';
import { Note } from '../models/Note';

async function assertSemester(userId: string, semesterId: string) {
  const semester = await Semester.findOne({ _id: semesterId, user: userId });
  if (!semester) throw new AppError('Semester not found', 404);
  return semester;
}

export const listCourses = asyncHandler(async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { user: req.user!._id };
  if (req.query.semesterId) filter.semester = req.query.semesterId;
  const courses = await Course.find(filter).sort({ name: 1 });
  res.json({ success: true, data: { courses } });
});

export const getCourse = asyncHandler(async (req: AuthRequest, res: Response) => {
  const course = await Course.findOne({ _id: req.params.id, user: req.user!._id }).populate(
    'semester',
    'name isArchived'
  );
  if (!course) throw new AppError('Course not found', 404);

  const [attendance, assignmentCount, examCount, noteCount] = await Promise.all([
    Attendance.findOne({ course: course._id, user: req.user!._id }),
    Assignment.countDocuments({ course: course._id, user: req.user!._id }),
    Exam.countDocuments({ course: course._id, user: req.user!._id }),
    Note.countDocuments({ course: course._id, user: req.user!._id }),
  ]);

  res.json({
    success: true,
    data: {
      course,
      attendance,
      counts: { assignments: assignmentCount, exams: examCount, notes: noteCount },
    },
  });
});

export const createCourse = asyncHandler(async (req: AuthRequest, res: Response) => {
  await assertSemester(String(req.user!._id), req.body.semester);
  const course = await Course.create({ ...req.body, user: req.user!._id });
  await Attendance.create({
    user: req.user!._id,
    course: course._id,
    classesAttended: 0,
    totalClasses: 0,
    targetPercent: 75,
    history: [],
  });
  res.status(201).json({ success: true, data: { course } });
});

export const updateCourse = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (req.body.semester) {
    await assertSemester(String(req.user!._id), req.body.semester);
  }
  const course = await Course.findOneAndUpdate(
    { _id: req.params.id, user: req.user!._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!course) throw new AppError('Course not found', 404);
  res.json({ success: true, data: { course } });
});

export const deleteCourse = asyncHandler(async (req: AuthRequest, res: Response) => {
  const course = await Course.findOneAndDelete({ _id: req.params.id, user: req.user!._id });
  if (!course) throw new AppError('Course not found', 404);
  await Promise.all([
    Assignment.deleteMany({ course: course._id, user: req.user!._id }),
    Attendance.deleteMany({ course: course._id, user: req.user!._id }),
    Exam.deleteMany({ course: course._id, user: req.user!._id }),
    Note.deleteMany({ course: course._id, user: req.user!._id }),
  ]);
  res.json({ success: true, message: 'Course deleted' });
});
