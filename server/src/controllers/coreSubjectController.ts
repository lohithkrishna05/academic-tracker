import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { CoreSubject, DEFAULT_CORE_SUBJECTS } from '../models/CoreSubject';

function subjectProgress(subject: { topics: { status: string }[] }) {
  if (!subject.topics.length) return 0;
  const done = subject.topics.filter((t) => t.status === 'completed').length;
  return Math.round((done / subject.topics.length) * 100);
}

export const listSubjects = asyncHandler(async (req: AuthRequest, res: Response) => {
  let subjects = await CoreSubject.find({ user: req.user!._id }).sort({ name: 1 });
  if (!subjects.length) {
    subjects = await CoreSubject.insertMany(
      DEFAULT_CORE_SUBJECTS.map((s) => ({
        user: req.user!._id,
        name: s.name,
        isCustom: false,
        topics: s.topics.map((title) => ({
          title,
          status: 'not_started',
          revisionCount: 0,
          resourceLinks: [],
          confidence: 1,
        })),
      }))
    );
  }

  const withProgress = subjects.map((s) => ({
    ...s.toObject(),
    progressPercent: subjectProgress(s),
  }));

  const overall =
    withProgress.length === 0
      ? 0
      : Math.round(
          withProgress.reduce((sum, s) => sum + s.progressPercent, 0) / withProgress.length
        );

  res.json({
    success: true,
    data: { subjects: withProgress, overallPlacementPrep: overall },
  });
});

export const createSubject = asyncHandler(async (req: AuthRequest, res: Response) => {
  const subject = await CoreSubject.create({
    user: req.user!._id,
    name: req.body.name,
    isCustom: true,
    topics: (req.body.topics || []).map((title: string) => ({
      title,
      status: 'not_started',
      revisionCount: 0,
      resourceLinks: [],
      confidence: 1,
    })),
  });
  res.status(201).json({ success: true, data: { subject } });
});

export const updateSubject = asyncHandler(async (req: AuthRequest, res: Response) => {
  const subject = await CoreSubject.findOneAndUpdate(
    { _id: req.params.id, user: req.user!._id },
    { name: req.body.name },
    { new: true }
  );
  if (!subject) throw new AppError('Subject not found', 404);
  res.json({ success: true, data: { subject } });
});

export const deleteSubject = asyncHandler(async (req: AuthRequest, res: Response) => {
  const subject = await CoreSubject.findOneAndDelete({
    _id: req.params.id,
    user: req.user!._id,
  });
  if (!subject) throw new AppError('Subject not found', 404);
  res.json({ success: true, message: 'Subject deleted' });
});

export const addTopic = asyncHandler(async (req: AuthRequest, res: Response) => {
  const subject = await CoreSubject.findOne({ _id: req.params.id, user: req.user!._id });
  if (!subject) throw new AppError('Subject not found', 404);
  subject.topics.push({
    title: req.body.title,
    status: req.body.status || 'not_started',
    notes: req.body.notes,
    importantPoints: req.body.importantPoints,
    revisionCount: 0,
    resourceLinks: req.body.resourceLinks || [],
    confidence: req.body.confidence || 1,
  });
  await subject.save();
  res.status(201).json({ success: true, data: { subject } });
});

export const updateTopic = asyncHandler(async (req: AuthRequest, res: Response) => {
  const subject = await CoreSubject.findOne({ _id: req.params.id, user: req.user!._id });
  if (!subject) throw new AppError('Subject not found', 404);
  const topic = subject.topics.find((t) => String(t._id) === req.params.topicId);
  if (!topic) throw new AppError('Topic not found', 404);

  Object.assign(topic, req.body);
  if (req.body.incrementRevision) {
    topic.revisionCount += 1;
  }
  await subject.save();
  res.json({ success: true, data: { subject, topic } });
});

export const deleteTopic = asyncHandler(async (req: AuthRequest, res: Response) => {
  const subject = await CoreSubject.findOne({ _id: req.params.id, user: req.user!._id });
  if (!subject) throw new AppError('Subject not found', 404);
  const before = subject.topics.length;
  subject.topics = subject.topics.filter((t) => String(t._id) !== req.params.topicId) as typeof subject.topics;
  if (subject.topics.length === before) throw new AppError('Topic not found', 404);
  await subject.save();
  res.json({ success: true, data: { subject } });
});
