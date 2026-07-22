import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { Assignment } from '../models/Assignment';
import { Course } from '../models/Course';

async function assertCourse(userId: string, courseId: string) {
  const course = await Course.findOne({ _id: courseId, user: userId });
  if (!course) throw new AppError('Course not found', 404);
  return course;
}

export const listAssignments = asyncHandler(async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { user: req.user!._id };
  if (req.query.courseId) filter.course = req.query.courseId;
  if (req.query.status) filter.status = req.query.status;
  const assignments = await Assignment.find(filter)
    .populate('course', 'name code colorTag')
    .sort({ dueDate: 1 });
  res.json({ success: true, data: { assignments } });
});

export const getAssignment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const assignment = await Assignment.findOne({
    _id: req.params.id,
    user: req.user!._id,
  }).populate('course', 'name code colorTag');
  if (!assignment) throw new AppError('Assignment not found', 404);
  res.json({ success: true, data: { assignment } });
});

export const createAssignment = asyncHandler(async (req: AuthRequest, res: Response) => {
  await assertCourse(String(req.user!._id), req.body.course);
  const files =
    (req.files as Express.Multer.File[] | undefined)?.map((f) => ({
      originalName: f.originalname,
      filename: f.filename,
      path: f.path,
      mimetype: f.mimetype,
      size: f.size,
    })) || [];

  const assignment = await Assignment.create({
    ...req.body,
    user: req.user!._id,
    files,
  });
  res.status(201).json({ success: true, data: { assignment } });
});

export const updateAssignment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const assignment = await Assignment.findOne({ _id: req.params.id, user: req.user!._id });
  if (!assignment) throw new AppError('Assignment not found', 404);

  const uploads =
    (req.files as Express.Multer.File[] | undefined)?.map((f) => ({
      originalName: f.originalname,
      filename: f.filename,
      path: f.path,
      mimetype: f.mimetype,
      size: f.size,
    })) || [];

  Object.assign(assignment, req.body);
  if (uploads.length) {
    assignment.files.push(...uploads);
  }
  await assignment.save();
  res.json({ success: true, data: { assignment } });
});

export const deleteAssignment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const assignment = await Assignment.findOneAndDelete({
    _id: req.params.id,
    user: req.user!._id,
  });
  if (!assignment) throw new AppError('Assignment not found', 404);
  res.json({ success: true, message: 'Assignment deleted' });
});
