import { Response } from 'express';
import { Types } from 'mongoose';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { Course } from '../models/Course';
import { Semester } from '../models/Semester';
import { Attendance } from '../models/Attendance';
import { AttendanceRecord, AttendanceRecordStatus } from '../models/AttendanceRecord';
import { Holiday } from '../models/Holiday';
import { Timetable } from '../models/Timetable';
import {
  combineDateAndTime,
  computeCourseSummary,
  findActiveTimetable,
  isConductedStatus,
  isHolidayForCourse,
  parseTimeToMinutes,
  startOfDay,
} from '../services/attendanceSmartService';
import dayjs from '../utils/dayjs';

function paramId(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

export const getTodayClasses = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = req.user!._id;
  const date = startOfDay((req.query.date as string) || new Date());
  const dayOfWeek = date.getDay();

  const semesterId = req.query.semesterId as string | undefined;
  let semesters = await Semester.find({
    user: userId,
    isArchived: false,
    ...(semesterId ? { _id: semesterId } : {}),
  });

  const classes: unknown[] = [];

  for (const semester of semesters) {
    const timetable = await findActiveTimetable(userId, String(semester._id), date);
    if (!timetable) continue;

    const entries = timetable.entries.filter((e) => e.dayOfWeek === dayOfWeek);
    for (const entry of entries) {
      const holidayInfo = await isHolidayForCourse(userId, String(entry.course), date);
      const key = {
        user: userId,
        course: entry.course,
        date,
        startTime: entry.startTime,
        endTime: entry.endTime,
      };
      const insert = {
        $setOnInsert: {
          ...key,
          semester: semester._id,
          timetable: timetable._id,
          timetableEntryId: entry._id,
          status: holidayInfo.holiday ? 'holiday' : 'pending',
          conducted: false,
          isExtra: false,
          note: holidayInfo.name,
        },
      };
      // Upsert instead of find-then-create: parallel loads of this page (a reload, or
      // React's double effect in development) would otherwise hit the unique index.
      let record;
      try {
        record = await AttendanceRecord.findOneAndUpdate(key, insert, {
          upsert: true,
          returnDocument: 'after',
          setDefaultsOnInsert: true,
        });
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        record = await AttendanceRecord.findOne(key);
      }
      if (!record) continue;

      const course = await Course.findById(entry.course);
      classes.push({
        record,
        course,
        faculty: entry.faculty || course?.faculty,
        room: entry.room || course?.classroom,
        timetableId: timetable._id,
        version: timetable.version,
      });
    }
  }

  // Also include extras for the day
  const extras = await AttendanceRecord.find({
    user: userId,
    date,
    isExtra: true,
  }).populate('course');

  res.json({
    success: true,
    data: {
      date,
      classes,
      extras,
    },
  });
});

export const markClass = asyncHandler(async (req: AuthRequest, res: Response) => {
  const id = paramId(req.params.id);
  const { conducted, attended, status, note } = req.body as {
    conducted?: boolean;
    attended?: boolean;
    status?: AttendanceRecordStatus;
    note?: string;
  };

  const record = await AttendanceRecord.findOne({ _id: id, user: req.user!._id });
  if (!record) throw new AppError('Attendance record not found', 404);

  let nextStatus: AttendanceRecordStatus = record.status;

  if (status) {
    nextStatus = status;
  } else if (conducted === false) {
    nextStatus = 'cancelled';
  } else if (conducted === true) {
    nextStatus = attended ? 'present' : 'absent';
  }

  record.status = nextStatus;
  record.conducted = isConductedStatus(nextStatus);
  record.note = note ?? record.note;
  record.markedAt = new Date();
  await record.save();

  const summary = await computeCourseSummary(req.user!._id, String(record.course));
  res.json({ success: true, data: { record, summary } });
});

export const addExtraClass = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { courseId, date, startTime, endTime, attended = true, note } = req.body;
  const course = await Course.findOne({ _id: courseId, user: req.user!._id });
  if (!course) throw new AppError('Course not found', 404);

  const day = startOfDay(date || new Date());
  const record = await AttendanceRecord.create({
    user: req.user!._id,
    course: course._id,
    semester: course.semester,
    date: day,
    startTime: startTime || '00:00',
    endTime: endTime || '00:00',
    status: attended ? 'extra' : 'absent',
    isExtra: true,
    conducted: true,
    note,
    markedAt: new Date(),
  });

  const summary = await computeCourseSummary(req.user!._id, String(course._id));
  res.status(201).json({ success: true, data: { record, summary } });
});

export const getCourseSmartAttendance = asyncHandler(async (req: AuthRequest, res: Response) => {
  const courseId = paramId(req.params.courseId);
  const course = await Course.findOne({ _id: courseId, user: req.user!._id });
  if (!course) throw new AppError('Course not found', 404);

  const summary = await computeCourseSummary(req.user!._id, courseId);
  const records = await AttendanceRecord.find({ user: req.user!._id, course: courseId }).sort({
    date: -1,
    startTime: -1,
  });

  // Keep legacy document for target edits
  const legacy = await Attendance.findOneAndUpdate(
    { user: req.user!._id, course: courseId },
    {
      $setOnInsert: {
        user: req.user!._id,
        course: courseId,
        targetPercent: 75,
        classesAttended: summary.present,
        totalClasses: summary.conducted,
        history: [],
      },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  res.json({
    success: true,
    data: {
      summary,
      records,
      attendance: legacy,
      insights: buildInsights(summary),
    },
  });
});

function buildInsights(summary: Awaited<ReturnType<typeof computeCourseSummary>>) {
  const insights: string[] = [];
  if (summary.conducted === 0) {
    insights.push('No conducted classes yet. Mark today\'s timetable classes to start tracking.');
  } else if (summary.risk === 'critical') {
    insights.push(
      `Attendance is critical at ${summary.percent}%. Attend the next ${summary.needNextN} class(es) to reach ${summary.targetPercent}%.`
    );
  } else if (summary.risk === 'warning') {
    insights.push(
      `You are at the target edge (${summary.percent}%). You can skip at most ${summary.skipCapacity} more class(es).`
    );
  } else {
    insights.push(
      `Safe zone: ${summary.percent}% with skip capacity of ${summary.skipCapacity} class(es).`
    );
  }
  if (summary.pending > 0) {
    insights.push(`${summary.pending} class(es) still pending confirmation.`);
  }
  return insights;
}

export const updateTarget = asyncHandler(async (req: AuthRequest, res: Response) => {
  const courseId = paramId(req.params.courseId);
  const course = await Course.findOne({ _id: courseId, user: req.user!._id });
  if (!course) throw new AppError('Course not found', 404);

  await Attendance.findOneAndUpdate(
    { user: req.user!._id, course: courseId },
    { targetPercent: req.body.targetPercent },
    { upsert: true, setDefaultsOnInsert: true }
  );

  const summary = await computeCourseSummary(req.user!._id, courseId);
  res.json({ success: true, data: { summary } });
});

export const getAttendanceHistory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const courseId = paramId(req.params.courseId);
  const month = (req.query.month as string) || dayjs().toDate().toISOString().slice(0, 7);
  const start = dayjs(`${month}-01`).startOf('month').toDate();
  const end = dayjs(`${month}-01`).endOf('month').toDate();

  const records = await AttendanceRecord.find({
    user: req.user!._id,
    course: courseId,
    date: { $gte: start, $lte: end },
  }).sort({ date: 1, startTime: 1 });

  res.json({ success: true, data: { records, month } });
});

export const getAttendanceTrends = asyncHandler(async (req: AuthRequest, res: Response) => {
  const courseId = paramId(req.params.courseId);
  const records = await AttendanceRecord.find({
    user: req.user!._id,
    course: courseId,
    status: { $in: ['present', 'absent', 'extra'] },
  }).sort({ date: 1 });

  let present = 0;
  let conducted = 0;
  const trend: { date: string; percent: number; present: number; conducted: number }[] = [];

  for (const r of records) {
    conducted += 1;
    if (r.status === 'present' || r.status === 'extra') present += 1;
    trend.push({
      date: startOfDay(r.date).toISOString().slice(0, 10),
      percent: Math.round((present / conducted) * 1000) / 10,
      present,
      conducted,
    });
  }

  res.json({ success: true, data: { trend } });
});

// ---- Timetable ----

export const listTimetables = asyncHandler(async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { user: req.user!._id };
  if (req.query.semesterId) filter.semester = req.query.semesterId;
  const timetables = await Timetable.find(filter).sort({ version: -1 });
  res.json({ success: true, data: { timetables } });
});

export const getTimetable = asyncHandler(async (req: AuthRequest, res: Response) => {
  const timetable = await Timetable.findOne({
    _id: paramId(req.params.id),
    user: req.user!._id,
  }).populate('entries.course', 'name code colorTag');
  if (!timetable) throw new AppError('Timetable not found', 404);
  res.json({ success: true, data: { timetable } });
});

/**
 * Creates the next timetable version for a semester and closes the previous active one the
 * day before the new version takes effect. Shared by manual creation and the AI import.
 */
export async function createTimetableVersion(
  userId: Types.ObjectId | string,
  semesterId: string,
  options: {
    effectiveFrom?: string | Date;
    name?: string;
    sourceType: 'manual' | 'pdf' | 'image' | 'excel';
    sourceFile?: Record<string, unknown>;
    entries: unknown[];
    notes?: string;
  }
) {
  const effectiveFrom = startOfDay(options.effectiveFrom || new Date());
  const latest = await Timetable.findOne({ user: userId, semester: semesterId }).sort({
    version: -1,
  });
  const version = (latest?.version || 0) + 1;

  const timetable = new Timetable({
    user: userId,
    semester: semesterId,
    name: options.name || `Timetable v${version}`,
    version,
    effectiveFrom,
    effectiveTo: null,
    isActive: true,
    sourceType: options.sourceType,
    sourceFile: options.sourceFile,
    entries: options.entries,
    notes: options.notes,
  });
  // Validate before touching the current version, so bad entries can't leave the
  // semester with no active timetable
  await timetable.validate();

  if (latest && latest.isActive) {
    latest.effectiveTo = dayjs(effectiveFrom).subtract(1, 'day').toDate();
    latest.isActive = false;
    await latest.save();
  }

  return timetable.save();
}

export const createTimetable = asyncHandler(async (req: AuthRequest, res: Response) => {
  const semesterId = req.body.semester || req.body.semesterId;
  const semester = await Semester.findOne({ _id: semesterId, user: req.user!._id });
  if (!semester) throw new AppError('Semester not found', 404);

  const file = req.file;
  let sourceType: 'manual' | 'pdf' | 'image' | 'excel' = req.body.sourceType || 'manual';
  if (file) {
    if (file.mimetype.includes('pdf')) sourceType = 'pdf';
    else if (file.mimetype.includes('sheet') || file.originalname.match(/\.xlsx?$/i))
      sourceType = 'excel';
    else if (file.mimetype.startsWith('image/')) sourceType = 'image';
  }

  let entries: unknown[] = [];
  try {
    entries =
      typeof req.body.entries === 'string' ? JSON.parse(req.body.entries) : req.body.entries || [];
  } catch {
    throw new AppError('Timetable entries are not valid JSON', 400);
  }

  const timetable = await createTimetableVersion(req.user!._id, String(semesterId), {
    effectiveFrom: req.body.effectiveFrom,
    name: req.body.name,
    sourceType,
    sourceFile: file
      ? {
          originalName: file.originalname,
          filename: file.filename,
          path: file.path,
          mimetype: file.mimetype,
          size: file.size,
        }
      : undefined,
    entries,
    notes: req.body.notes,
  });

  res.status(201).json({ success: true, data: { timetable } });
});

export const updateTimetableEntries = asyncHandler(async (req: AuthRequest, res: Response) => {
  const timetable = await Timetable.findOne({
    _id: paramId(req.params.id),
    user: req.user!._id,
  });
  if (!timetable) throw new AppError('Timetable not found', 404);
  if (req.body.entries) timetable.entries = req.body.entries;
  if (req.body.name) timetable.name = req.body.name;
  if (req.body.notes !== undefined) timetable.notes = req.body.notes;
  if (req.body.effectiveFrom) timetable.effectiveFrom = startOfDay(req.body.effectiveFrom);
  if (req.body.effectiveTo !== undefined) {
    timetable.effectiveTo = req.body.effectiveTo ? startOfDay(req.body.effectiveTo) : null;
  }
  await timetable.save();
  res.json({ success: true, data: { timetable } });
});

export const createHoliday = asyncHandler(async (req: AuthRequest, res: Response) => {
  const holiday = await Holiday.create({
    user: req.user!._id,
    semester: req.body.semester,
    date: startOfDay(req.body.date),
    endDate: req.body.endDate ? startOfDay(req.body.endDate) : undefined,
    name: req.body.name,
    appliesToAllCourses: req.body.appliesToAllCourses !== false,
    courseIds: req.body.courseIds || [],
  });
  res.status(201).json({ success: true, data: { holiday } });
});

export const listHolidays = asyncHandler(async (req: AuthRequest, res: Response) => {
  const filter: Record<string, unknown> = { user: req.user!._id };
  if (req.query.semesterId) filter.semester = req.query.semesterId;
  const holidays = await Holiday.find(filter).sort({ date: 1 });
  res.json({ success: true, data: { holidays } });
});

export const deleteHoliday = asyncHandler(async (req: AuthRequest, res: Response) => {
  const holiday = await Holiday.findOneAndDelete({
    _id: paramId(req.params.id),
    user: req.user!._id,
  });
  if (!holiday) throw new AppError('Holiday not found', 404);
  res.json({ success: true, message: 'Holiday deleted' });
});

/** Ensure pending records exist for a date range from active timetable. */
export async function materializePendingForUser(
  userId: Types.ObjectId | string,
  from: Date,
  to: Date
) {
  const semesters = await Semester.find({ user: userId, isArchived: false });
  for (const semester of semesters) {
    let cursor = startOfDay(from);
    const end = startOfDay(to);
    while (cursor <= end) {
      const timetable = await findActiveTimetable(userId, String(semester._id), cursor);
      if (timetable) {
        const dow = cursor.getDay();
        for (const entry of timetable.entries.filter((e) => e.dayOfWeek === dow)) {
          const holidayInfo = await isHolidayForCourse(userId, String(entry.course), cursor);
          await AttendanceRecord.findOneAndUpdate(
            {
              user: userId,
              course: entry.course,
              date: cursor,
              startTime: entry.startTime,
              endTime: entry.endTime,
            },
            {
              $setOnInsert: {
                user: userId,
                course: entry.course,
                semester: semester._id,
                timetable: timetable._id,
                timetableEntryId: entry._id,
                date: cursor,
                startTime: entry.startTime,
                endTime: entry.endTime,
                status: holidayInfo.holiday ? 'holiday' : 'pending',
                conducted: false,
                isExtra: false,
                note: holidayInfo.name,
                notifiedPending: false,
              },
            },
            { upsert: true }
          );
        }
      }
      cursor = dayjs(cursor).add(1, 'day').toDate();
    }
  }
}

export { combineDateAndTime, parseTimeToMinutes };
