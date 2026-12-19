import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { CoreSubject, ICoreSubject, LEGACY_GENERIC_SUBJECTS } from '../models/CoreSubject';
import { User } from '../models/User';
import { prepSuggestionsFor } from '../constants/academics';
import { Types } from 'mongoose';

function newTopic(title: string) {
  return { title, status: 'not_started', revisionCount: 0, resourceLinks: [], confidence: 1 };
}

function isUntouched(subject: ICoreSubject) {
  return subject.topics.every(
    (t) =>
      t.status === 'not_started' &&
      !t.revisionCount &&
      !t.notes &&
      !t.importantPoints &&
      (t.confidence ?? 1) <= 1 &&
      !(t.resourceLinks || []).length
  );
}

/** Adds the branch's suggested subjects the user doesn't already have. Returns how many were added. */
async function addMissingSuggestions(userId: Types.ObjectId, branch: string | undefined) {
  const existing = await CoreSubject.find({ user: userId }).select('name');
  const have = new Set(existing.map((s) => s.name.trim().toLowerCase()));
  const missing = prepSuggestionsFor(branch).filter((s) => !have.has(s.name.toLowerCase()));
  if (missing.length) {
    await CoreSubject.insertMany(
      missing.map((s) => ({
        user: userId,
        name: s.name,
        isCustom: false,
        topics: s.topics.map(newTopic),
      }))
    );
  }
  return missing.length;
}

/**
 * First visit for a user with a branch: replace untouched generic subjects with the branch
 * suggestions, once. The flag is claimed atomically so two parallel loads can't both seed,
 * and so deleting every subject later doesn't bring them back.
 */
async function seedBranchPrepOnce(userId: Types.ObjectId, branch: string | undefined) {
  if (!branch) return;
  const claimed = await User.updateOne(
    { _id: userId, prepSeeded: { $ne: true } },
    { $set: { prepSeeded: true } }
  );
  if (claimed.modifiedCount === 0) return;

  const legacy = await CoreSubject.find({
    user: userId,
    isCustom: false,
    name: { $in: LEGACY_GENERIC_SUBJECTS },
  });
  const removable = legacy.filter(isUntouched).map((s) => s._id);
  if (removable.length) await CoreSubject.deleteMany({ _id: { $in: removable } });

  await addMissingSuggestions(userId, branch);
}

function subjectProgress(subject: { topics: { status: string }[] }) {
  if (!subject.topics.length) return 0;
  const done = subject.topics.filter((t) => t.status === 'completed').length;
  return Math.round((done / subject.topics.length) * 100);
}

export const listSubjects = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = req.user!;
  await seedBranchPrepOnce(user._id as Types.ObjectId, user.branch);
  const subjects = await CoreSubject.find({ user: user._id }).sort({ name: 1 });
  const have = new Set(subjects.map((s) => s.name.trim().toLowerCase()));
  const missingSuggestions = prepSuggestionsFor(user.branch)
    .map((s) => s.name)
    .filter((name) => !have.has(name.toLowerCase()));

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
    data: {
      subjects: withProgress,
      overallPlacementPrep: overall,
      branch: user.branch ?? null,
      missingSuggestions,
    },
  });
});

export const applySuggestions = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = req.user!;
  if (!user.branch) throw new AppError('Set your branch in Profile first', 400);
  const added = await addMissingSuggestions(user._id as Types.ObjectId, user.branch);
  await User.updateOne({ _id: user._id }, { $set: { prepSeeded: true } });
  res.json({
    success: true,
    message: added ? `Added ${added} subject${added === 1 ? '' : 's'}` : 'Nothing new to add',
    data: { added },
  });
});

export const createSubject = asyncHandler(async (req: AuthRequest, res: Response) => {
  const name = String(req.body.name).trim();
  const escaped = name.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
  const duplicate = await CoreSubject.findOne({
    user: req.user!._id,
    name: { $regex: `^${escaped}$`, $options: 'i' },
  });
  if (duplicate) throw new AppError('You already have a subject with that name', 409);
  const subject = await CoreSubject.create({
    user: req.user!._id,
    name,
    isCustom: true,
    topics: (Array.isArray(req.body.topics) ? req.body.topics : []).map((title: string) =>
      newTopic(String(title))
    ),
  });
  res.status(201).json({ success: true, data: { subject } });
});

export const updateSubject = asyncHandler(async (req: AuthRequest, res: Response) => {
  const subject = await CoreSubject.findOneAndUpdate(
    { _id: req.params.id, user: req.user!._id },
    { name: String(req.body.name ?? '').trim() },
    { returnDocument: 'after', runValidators: true }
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

  const { title, status, notes, importantPoints, resourceLinks, confidence } = req.body;
  if (title !== undefined) topic.title = title;
  if (status !== undefined) topic.status = status;
  if (notes !== undefined) topic.notes = notes;
  if (importantPoints !== undefined) topic.importantPoints = importantPoints;
  if (resourceLinks !== undefined) topic.resourceLinks = resourceLinks;
  if (confidence !== undefined) topic.confidence = confidence;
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
