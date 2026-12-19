import { Response } from 'express';
import { Types } from 'mongoose';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { Semester } from '../models/Semester';
import { Course } from '../models/Course';
import { analyzeTimetableFile, isTimetableAiConfigured, parseTime } from '../services/timetableAiService';
import { createTimetableVersion } from './smartAttendanceController';

const COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#4f46e5', '#be123c'];

export const timetableAiStatus = asyncHandler(async (_req: AuthRequest, res: Response) => {
  res.json({ success: true, data: { configured: isTimetableAiConfigured() } });
});

/** Reads an uploaded timetable with AI. Nothing is saved: the user reviews the result first. */
export const analyzeTimetable = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.file) throw new AppError('Choose a timetable file to analyse', 400);
  const analysis = await analyzeTimetableFile(req.file);
  res.json({ success: true, data: analysis });
});

interface ImportSubject {
  key: string;
  code?: string;
  name: string;
  faculty?: string;
  room?: string;
  credits?: number;
  include?: boolean;
}

interface ImportSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectKey: string;
  faculty?: string;
  room?: string;
}

function str(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** A short code from a name when the timetable printed none: "Operating Systems" → "OS". */
function codeFromName(name: string) {
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean);
  const initials = words.length > 1 ? words.map((w) => w[0]).join('') : name.slice(0, 6);
  return initials.toUpperCase().slice(0, 10) || 'SUBJ';
}

function minutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Adds the reviewed subjects to the semester (reusing courses that already exist there) and
 * publishes their class times as a new timetable version, which the attendance module reads.
 */
export const importTimetable = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = req.user!._id as Types.ObjectId;
  const semesterId = str(req.body.semesterId, 40);
  if (!Types.ObjectId.isValid(semesterId)) throw new AppError('Select a semester', 400);
  const semester = await Semester.findOne({ _id: semesterId, user: userId });
  if (!semester) throw new AppError('Semester not found', 404);
  if (semester.isArchived) throw new AppError('Restore this semester before adding a timetable', 400);

  const rawSubjects: ImportSubject[] = Array.isArray(req.body.subjects) ? req.body.subjects : [];
  const rawSlots: ImportSlot[] = Array.isArray(req.body.slots) ? req.body.slots : [];
  if (rawSubjects.length > 60 || rawSlots.length > 300) {
    throw new AppError('This timetable is too large to import', 400);
  }

  const subjects = rawSubjects
    .filter((s) => s && s.include !== false)
    .map((s) => ({
      key: str(s.key, 20),
      name: str(s.name, 120),
      code: str(s.code, 40).toUpperCase(),
      faculty: str(s.faculty, 120),
      room: str(s.room, 80),
      credits: Number.isFinite(Number(s.credits)) && Number(s.credits) > 0 && Number(s.credits) <= 20
        ? Number(s.credits)
        : undefined,
    }))
    .filter((s) => s.key && s.name);
  if (!subjects.length) throw new AppError('Select at least one subject to add', 400);

  const existing = await Course.find({ user: userId, semester: semester._id });
  const byCode = new Map(existing.map((c) => [c.code.toUpperCase(), c]));
  const byName = new Map(existing.map((c) => [c.name.toLowerCase(), c]));
  const courseIdByKey = new Map<string, Types.ObjectId>();
  const created: string[] = [];
  const reused: string[] = [];
  const usedCodes = new Set(byCode.keys());

  for (const s of subjects) {
    const match = (s.code && byCode.get(s.code)) || byName.get(s.name.toLowerCase());
    if (match) {
      courseIdByKey.set(s.key, match._id as Types.ObjectId);
      reused.push(match.name);
      continue;
    }
    let code = s.code || codeFromName(s.name);
    for (let n = 2; usedCodes.has(code); n += 1) code = `${(s.code || codeFromName(s.name)).slice(0, 36)}-${n}`;
    usedCodes.add(code);
    const course = await Course.create({
      user: userId,
      semester: semester._id,
      name: s.name,
      code,
      faculty: s.faculty || undefined,
      classroom: s.room || undefined,
      ...(s.credits !== undefined ? { credits: s.credits } : {}),
      colorTag: COLORS[(existing.length + created.length) % COLORS.length],
    });
    byCode.set(code, course);
    byName.set(s.name.toLowerCase(), course);
    courseIdByKey.set(s.key, course._id as Types.ObjectId);
    created.push(course.name);
  }

  const seen = new Set<string>();
  const entries = [];
  for (const slot of rawSlots) {
    const course = courseIdByKey.get(str(slot?.subjectKey, 20));
    const day = Number(slot?.dayOfWeek);
    const start = parseTime(slot?.startTime);
    const end = parseTime(slot?.endTime);
    if (!course || !Number.isInteger(day) || day < 0 || day > 6 || !start || !end) continue;
    if (minutes(end) <= minutes(start)) continue;
    const key = `${day}|${start}|${end}|${course}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({
      dayOfWeek: day,
      startTime: start,
      endTime: end,
      course,
      faculty: str(slot.faculty, 120) || undefined,
      room: str(slot.room, 80) || undefined,
    });
  }

  let timetable = null;
  if (entries.length) {
    const sourceType = ['pdf', 'image', 'excel'].includes(req.body.sourceType) ? req.body.sourceType : 'image';
    timetable = await createTimetableVersion(userId, String(semester._id), {
      effectiveFrom: req.body.effectiveFrom,
      name: str(req.body.name, 120) || undefined,
      sourceType,
      entries,
      notes: 'Imported with the timetable assistant',
    });
  }

  res.status(201).json({
    success: true,
    message: timetable
      ? `Added ${subjects.length} subject${subjects.length === 1 ? '' : 's'} and ${entries.length} weekly class${entries.length === 1 ? '' : 'es'} to ${semester.name}`
      : `Added ${subjects.length} subject${subjects.length === 1 ? '' : 's'} to ${semester.name}`,
    data: { timetable, created, reused, classCount: entries.length },
  });
});
