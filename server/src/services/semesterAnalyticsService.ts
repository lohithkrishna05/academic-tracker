import { Types } from 'mongoose';
import { Semester } from '../models/Semester';
import { Course } from '../models/Course';
import { Assignment } from '../models/Assignment';
import { Attendance } from '../models/Attendance';
import { Exam } from '../models/Exam';

export interface SemesterAnalyticsSnapshot {
  semesterId: string;
  name: string;
  startDate?: string;
  endDate?: string;
  isArchived: boolean;
  archivedAt?: string;
  courseCount: number;
  assignmentTotal: number;
  assignmentCompleted: number;
  assignmentCompletion: number;
  attendancePercent: number;
  examCount: number;
  examsCompleted: number;
}

async function snapshotForSemester(
  userId: Types.ObjectId | string,
  semesterId: string
): Promise<SemesterAnalyticsSnapshot | null> {
  const semester = await Semester.findOne({ _id: semesterId, user: userId });
  if (!semester) return null;

  const courses = await Course.find({ semester: semesterId, user: userId });
  const courseIds = courses.map((c) => c._id);

  const [assignmentTotal, assignmentDone, attendanceDocs, examTotal, examDone] =
    await Promise.all([
      Assignment.countDocuments({ user: userId, course: { $in: courseIds } }),
      Assignment.countDocuments({
        user: userId,
        course: { $in: courseIds },
        status: { $in: ['submitted', 'graded'] },
      }),
      Attendance.find({ user: userId, course: { $in: courseIds } }),
      Exam.countDocuments({ user: userId, course: { $in: courseIds } }),
      Exam.countDocuments({
        user: userId,
        course: { $in: courseIds },
        status: 'completed',
      }),
    ]);

  let attended = 0;
  let total = 0;
  attendanceDocs.forEach((a) => {
    attended += a.classesAttended;
    total += a.totalClasses;
  });

  return {
    semesterId: String(semester._id),
    name: semester.name,
    startDate: semester.startDate?.toISOString(),
    endDate: semester.endDate?.toISOString(),
    isArchived: semester.isArchived,
    archivedAt: semester.isArchived ? semester.updatedAt.toISOString() : undefined,
    courseCount: courses.length,
    assignmentTotal,
    assignmentCompleted: assignmentDone,
    assignmentCompletion: assignmentTotal
      ? Math.round((assignmentDone / assignmentTotal) * 100)
      : 0,
    attendancePercent: total ? Math.round((attended / total) * 1000) / 10 : 0,
    examCount: examTotal,
    examsCompleted: examDone,
  };
}

export async function getArchivedSemesterAnalytics(userId: Types.ObjectId | string) {
  const archived = await Semester.find({ user: userId, isArchived: true }).sort({
    endDate: -1,
    updatedAt: -1,
  });

  const snapshots: SemesterAnalyticsSnapshot[] = [];
  for (const s of archived) {
    const snap = await snapshotForSemester(userId, String(s._id));
    if (snap) snapshots.push(snap);
  }
  return snapshots;
}

export async function compareSemesters(
  userId: Types.ObjectId | string,
  idA: string,
  idB: string
) {
  const [a, b] = await Promise.all([
    snapshotForSemester(userId, idA),
    snapshotForSemester(userId, idB),
  ]);
  if (!a || !b) return null;

  return {
    semesterA: a,
    semesterB: b,
    diff: {
      assignmentCompletion: a.assignmentCompletion - b.assignmentCompletion,
      attendancePercent: a.attendancePercent - b.attendancePercent,
      courseCount: a.courseCount - b.courseCount,
      examCompletionRate:
        (a.examCount ? (a.examsCompleted / a.examCount) * 100 : 0) -
        (b.examCount ? (b.examsCompleted / b.examCount) * 100 : 0),
    },
  };
}

export { snapshotForSemester };
