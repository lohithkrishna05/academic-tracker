import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { Application } from '../models/Application';

export const listApplications = asyncHandler(async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { user: req.user!._id };
  if (req.query.status) filter.status = req.query.status;
  const applications = await Application.find(filter).sort({ deadline: 1, createdAt: -1 });
  res.json({ success: true, data: { applications } });
});

export const getApplication = asyncHandler(async (req: AuthRequest, res: Response) => {
  const application = await Application.findOne({ _id: req.params.id, user: req.user!._id });
  if (!application) throw new AppError('Application not found', 404);
  res.json({ success: true, data: { application } });
});

export const createApplication = asyncHandler(async (req: AuthRequest, res: Response) => {
  const application = await Application.create({ ...req.body, user: req.user!._id });
  res.status(201).json({ success: true, data: { application } });
});

export const updateApplication = asyncHandler(async (req: AuthRequest, res: Response) => {
  const application = await Application.findOneAndUpdate(
    { _id: req.params.id, user: req.user!._id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!application) throw new AppError('Application not found', 404);
  res.json({ success: true, data: { application } });
});

export const addInterviewNote = asyncHandler(async (req: AuthRequest, res: Response) => {
  const application = await Application.findOne({ _id: req.params.id, user: req.user!._id });
  if (!application) throw new AppError('Application not found', 404);
  application.interviewNotes.push(req.body);
  await application.save();
  res.status(201).json({ success: true, data: { application } });
});

export const deleteApplication = asyncHandler(async (req: AuthRequest, res: Response) => {
  const application = await Application.findOneAndDelete({
    _id: req.params.id,
    user: req.user!._id,
  });
  if (!application) throw new AppError('Application not found', 404);
  res.json({ success: true, message: 'Application deleted' });
});
