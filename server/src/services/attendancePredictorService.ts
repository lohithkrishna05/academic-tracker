import { Types } from 'mongoose';
import { Course } from '../models/Course';
import { Semester } from '../models/Semester';
import {
  computeCourseSummary,
  findActiveTimetable,
  isHolidayForCourse,
  startOfDay,
} from './attendanceSmartService';
import dayjs from '../utils/dayjs';

export interface CourseAttendancePrediction {
  courseId: string;
  courseName: string;
  courseCode: string;
  currentPercent: number;
  targetPercent: number;
  present: number;
  conducted: number;
  remainingClasses: number;
  minAttendNeeded: number;
  projectedIfAllAttend: number;
  projectedIfAllMiss: number;
  willMeetTarget: boolean;
  confidence: 'high' | 'medium' | 'low';
  message: string;
}

function minAttendToMeetTarget(
  present: number,
  conducted: number,
  remaining: number,
  targetPercent: number
): number {
  if (remaining === 0) return 0;
  const target = targetPercent / 100;
  for (let attend = 0; attend <= remaining; attend++) {
    const miss = remaining - attend;
    const pct = (present + attend) / (conducted + remaining);
    if (pct >= target) return attend;
    void miss;
  }
  return remaining + 1;
}

async function countRemainingClasses(
  userId: Types.ObjectId | string,
  courseId: string,
  semesterId: string,
  fromDate: Date,
  toDate: Date
): Promise<number> {
  let count = 0;
  let cursor = startOfDay(fromDate);
  const end = startOfDay(toDate);

  while (cursor <= end) {
    const timetable = await findActiveTimetable(userId, semesterId, cursor);
    if (timetable) {
      const dow = cursor.getDay();
      const entries = timetable.entries.filter(
        (e) => e.dayOfWeek === dow && String(e.course) === String(courseId)
      );
      for (const entry of entries) {
        const holiday = await isHolidayForCourse(userId, courseId, cursor);
        if (!holiday.holiday) count += 1;
      }
    }
    cursor = dayjs(cursor).add(1, 'day').toDate();
  }
  return count;
}

export async function predictCourseAttendance(
  userId: Types.ObjectId | string,
  courseId: string
): Promise<CourseAttendancePrediction | null> {
  const course = await Course.findOne({ _id: courseId, user: userId });
  if (!course) return null;

  const summary = await computeCourseSummary(userId, courseId);
  const semester = await Semester.findById(course.semester);
  const endDate = semester?.endDate
    ? startOfDay(semester.endDate)
    : dayjs().add(60, 'day').toDate();
  const fromDate = startOfDay(new Date());

  const remaining = await countRemainingClasses(
    userId,
    courseId,
    String(course.semester),
    fromDate,
    endDate
  );

  const minNeeded = minAttendToMeetTarget(
    summary.present,
    summary.conducted,
    remaining,
    summary.targetPercent
  );

  const projectedIfAllAttend =
    summary.conducted + remaining > 0
      ? Math.round(
          ((summary.present + remaining) / (summary.conducted + remaining)) * 1000
        ) / 10
      : summary.percent;

  const projectedIfAllMiss =
    summary.conducted + remaining > 0
      ? Math.round((summary.present / (summary.conducted + remaining)) * 1000) / 10
      : summary.percent;

  const willMeetTarget = minNeeded <= remaining;
  const slack = remaining - minNeeded;

  let confidence: 'high' | 'medium' | 'low' = 'low';
  if (willMeetTarget && slack >= Math.ceil(remaining * 0.3)) confidence = 'high';
  else if (willMeetTarget) confidence = 'medium';

  let message: string;
  if (remaining === 0) {
    message =
      summary.percent >= summary.targetPercent
        ? 'Semester schedule complete — you met your target.'
        : 'No remaining classes — target cannot be improved further.';
  } else if (!willMeetTarget) {
    message = `Even if you attend every remaining class, you may fall short. Current ${summary.percent}% vs ${summary.targetPercent}% target.`;
  } else if (minNeeded === remaining) {
    message = `Attend all ${remaining} remaining class(es) to reach ${summary.targetPercent}%.`;
  } else {
    const canMiss = remaining - minNeeded;
    message = `Attend at least ${minNeeded} of ${remaining} remaining class(es). You can miss up to ${canMiss} and still hit ${summary.targetPercent}%.`;
  }

  return {
    courseId: String(course._id),
    courseName: course.name,
    courseCode: course.code,
    currentPercent: summary.percent,
    targetPercent: summary.targetPercent,
    present: summary.present,
    conducted: summary.conducted,
    remainingClasses: remaining,
    minAttendNeeded: Math.min(minNeeded, remaining),
    projectedIfAllAttend,
    projectedIfAllMiss,
    willMeetTarget: remaining === 0 ? summary.percent >= summary.targetPercent : willMeetTarget,
    confidence,
    message,
  };
}

export async function predictAllCourses(
  userId: Types.ObjectId | string
): Promise<CourseAttendancePrediction[]> {
  const courses = await Course.find({ user: userId });
  const predictions: CourseAttendancePrediction[] = [];
  for (const course of courses) {
    const p = await predictCourseAttendance(userId, String(course._id));
    if (p) predictions.push(p);
  }
  return predictions.sort((a, b) => a.currentPercent - b.currentPercent);
}
