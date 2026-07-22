import { Types } from 'mongoose';
import { AttendanceRecord, AttendanceRecordStatus } from '../models/AttendanceRecord';
import { Attendance } from '../models/Attendance';
import { Holiday } from '../models/Holiday';
import { Timetable } from '../models/Timetable';
import dayjs from '../utils/dayjs';

export type RiskLevel = 'safe' | 'warning' | 'critical';

export interface AttendanceSummary {
  courseId: string;
  present: number;
  absent: number;
  conducted: number;
  cancelled: number;
  holiday: number;
  pending: number;
  extra: number;
  percent: number;
  targetPercent: number;
  needNextN: number;
  skipCapacity: number;
  risk: RiskLevel;
}

export function startOfDay(date: Date | string): Date {
  return dayjs(date).startOf('day').toDate();
}

export function isConductedStatus(status: AttendanceRecordStatus): boolean {
  return status === 'present' || status === 'absent' || status === 'extra';
}

export function computeNeedNextN(present: number, conducted: number, targetPercent: number): number {
  if (targetPercent <= 0) return 0;
  const target = targetPercent / 100;
  if (conducted > 0 && present / conducted >= target) return 0;
  let n = 0;
  while (n < 500) {
    const p = (present + n) / (conducted + n || 1);
    if (p >= target) return n;
    n += 1;
  }
  return n;
}

export function computeSkipCapacity(
  present: number,
  conducted: number,
  targetPercent: number
): number {
  if (targetPercent <= 0 || conducted === 0) return 0;
  const target = targetPercent / 100;
  if (present / conducted < target) return 0;
  let s = 0;
  while (s < 500) {
    const next = present / (conducted + s + 1);
    if (next < target) return s;
    s += 1;
  }
  return s;
}

export function computeRisk(percent: number, targetPercent: number): RiskLevel {
  if (percent >= targetPercent + 5) return 'safe';
  if (percent >= targetPercent) return 'warning';
  return 'critical';
}

export async function getTargetPercent(userId: Types.ObjectId | string, courseId: string) {
  const legacy = await Attendance.findOne({ user: userId, course: courseId });
  return legacy?.targetPercent ?? 75;
}

export async function computeCourseSummary(
  userId: Types.ObjectId | string,
  courseId: string
): Promise<AttendanceSummary> {
  const records = await AttendanceRecord.find({ user: userId, course: courseId });
  const targetPercent = await getTargetPercent(userId, courseId);

  let present = 0;
  let absent = 0;
  let cancelled = 0;
  let holiday = 0;
  let pending = 0;
  let extra = 0;

  for (const r of records) {
    if (r.status === 'present') present += 1;
    else if (r.status === 'absent') absent += 1;
    else if (r.status === 'cancelled') cancelled += 1;
    else if (r.status === 'holiday') holiday += 1;
    else if (r.status === 'pending') pending += 1;
    else if (r.status === 'extra') {
      extra += 1;
      present += 1; // extra attended counts as present toward conducted
    }
  }

  const conducted = present + absent; // extra already folded into present
  const percent = conducted ? Math.round((present / conducted) * 1000) / 10 : 0;

  // Sync legacy Attendance counters for dashboard compatibility
  await Attendance.findOneAndUpdate(
    { user: userId, course: courseId },
    {
      classesAttended: present,
      totalClasses: conducted,
      targetPercent,
    },
    { upsert: true, setDefaultsOnInsert: true }
  );

  return {
    courseId: String(courseId),
    present,
    absent,
    conducted,
    cancelled,
    holiday,
    pending,
    extra,
    percent,
    targetPercent,
    needNextN: computeNeedNextN(present, conducted, targetPercent),
    skipCapacity: computeSkipCapacity(present, conducted, targetPercent),
    risk: computeRisk(percent, targetPercent),
  };
}

export async function findActiveTimetable(
  userId: Types.ObjectId | string,
  semesterId: string,
  onDate: Date
) {
  const day = startOfDay(onDate);
  return Timetable.findOne({
    user: userId,
    semester: semesterId,
    effectiveFrom: { $lte: day },
    $or: [{ effectiveTo: null }, { effectiveTo: { $gte: day } }],
  }).sort({ version: -1 });
}

export async function isHolidayForCourse(
  userId: Types.ObjectId | string,
  courseId: string,
  date: Date
): Promise<{ holiday: boolean; name?: string }> {
  const day = startOfDay(date);
  const holidays = await Holiday.find({
    user: userId,
    date: { $lte: day },
    $or: [{ endDate: null }, { endDate: { $exists: false } }, { endDate: { $gte: day } }],
  });

  for (const h of holidays) {
    const end = h.endDate ? startOfDay(h.endDate) : startOfDay(h.date);
    if (day < startOfDay(h.date) || day > end) continue;
    if (h.appliesToAllCourses) return { holiday: true, name: h.name };
    if (h.courseIds.some((id) => String(id) === String(courseId))) {
      return { holiday: true, name: h.name };
    }
  }
  return { holiday: false };
}

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function combineDateAndTime(date: Date, hhmm: string): Date {
  const d = startOfDay(date);
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h, m || 0, 0, 0);
  return d;
}
