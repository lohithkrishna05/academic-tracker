import { Response } from 'express';
import dayjs from '../utils/dayjs';
import { AuthRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import { Assignment } from '../models/Assignment';
import { Exam } from '../models/Exam';
import { Application } from '../models/Application';
import { Attendance } from '../models/Attendance';
import { Semester } from '../models/Semester';
import { Course } from '../models/Course';
import { CoreSubject } from '../models/CoreSubject';
import {
  UserSettings,
  defaultDashboardWidgets,
} from '../models/UserSettings';
import { predictAllCourses } from '../services/attendancePredictorService';
import { computePlacementReadiness } from '../services/placementReadinessService';

function remainingDays(date: Date) {
  return dayjs(date).startOf('day').diff(dayjs().startOf('day'), 'day');
}

export const getDashboard = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = req.user!._id;
  const horizon = dayjs().add(30, 'day').toDate();
  const now = new Date();

  const [
    assignments,
    exams,
    applications,
    attendanceDocs,
    activeSemesters,
    courses,
    subjects,
    settings,
    attendancePredictions,
    placementReadiness,
  ] = await Promise.all([
      Assignment.find({
        user: userId,
        dueDate: { $gte: dayjs().subtract(1, 'day').toDate(), $lte: horizon },
        status: { $nin: ['graded'] },
      })
        .populate('course', 'name code colorTag')
        .sort({ dueDate: 1 })
        .limit(20),
      Exam.find({
        user: userId,
        date: { $gte: dayjs().subtract(1, 'day').toDate(), $lte: horizon },
        status: 'upcoming',
      })
        .populate('course', 'name code colorTag')
        .sort({ date: 1 })
        .limit(20),
      Application.find({
        user: userId,
        deadline: { $gte: now, $lte: horizon },
        status: { $nin: ['joined', 'rejected'] },
      })
        .sort({ deadline: 1 })
        .limit(20),
      Attendance.find({ user: userId }),
      Semester.countDocuments({ user: userId, isArchived: false }),
      Course.find({ user: userId }),
      CoreSubject.find({ user: userId }),
      UserSettings.findOne({ user: userId }),
      predictAllCourses(userId),
      computePlacementReadiness(userId),
    ]);

  const deadlines = [
    ...assignments.map((a) => ({
      id: String(a._id),
      title: a.title,
      date: a.dueDate,
      remainingDays: remainingDays(a.dueDate),
      priority: a.priority,
      status: a.status,
      kind: a.type,
      source: 'assignment' as const,
      course: a.course,
    })),
    ...exams.map((e) => ({
      id: String(e._id),
      title: e.title,
      date: e.date,
      remainingDays: remainingDays(e.date),
      priority: 'high' as const,
      status: e.status,
      kind: e.type,
      source: 'exam' as const,
      course: e.course,
    })),
    ...applications.map((app) => ({
      id: String(app._id),
      title: `${app.company} — ${app.role}`,
      date: app.deadline!,
      remainingDays: remainingDays(app.deadline!),
      priority: 'high' as const,
      status: app.status,
      kind: 'placement',
      source: 'placement' as const,
      course: null,
    })),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const allAssignments = await Assignment.find({ user: userId });
  const assignmentDone = allAssignments.filter((a) =>
    ['submitted', 'graded'].includes(a.status)
  ).length;
  const assignmentCompletion = allAssignments.length
    ? Math.round((assignmentDone / allAssignments.length) * 100)
    : 0;

  let attended = 0;
  let totalClasses = 0;
  attendanceDocs.forEach((a) => {
    attended += a.classesAttended;
    totalClasses += a.totalClasses;
  });
  const attendanceProgress = totalClasses
    ? Math.round((attended / totalClasses) * 1000) / 10
    : 0;

  const subjectPercents = subjects.map((s) => {
    if (!s.topics.length) return 0;
    return Math.round(
      (s.topics.filter((t) => t.status === 'completed').length / s.topics.length) * 100
    );
  });
  const placementPrep = subjectPercents.length
    ? Math.round(subjectPercents.reduce((a, b) => a + b, 0) / subjectPercents.length)
    : 0;

  const semesterCompletion =
    activeSemesters === 0
      ? 0
      : Math.round((assignmentCompletion + attendanceProgress + placementPrep) / 3);

  const dashboardWidgets = settings?.dashboardWidgets ?? defaultDashboardWidgets;

  res.json({
    success: true,
    data: {
      upcomingDeadlines: deadlines.slice(0, 15),
      overallProgress: {
        semesterCompletion,
        assignmentCompletion,
        attendanceProgress,
        placementPrepProgress: placementPrep,
        activeSemesters,
        courseCount: courses.length,
      },
      dashboardWidgets,
      attendancePredictions,
      placementReadiness,
    },
  });
});

export const getCalendar = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = req.user!._id;
  const start = req.query.start
    ? dayjs(String(req.query.start)).toDate()
    : dayjs().startOf('month').toDate();
  const end = req.query.end
    ? dayjs(String(req.query.end)).toDate()
    : dayjs().endOf('month').toDate();

  const [assignments, exams, applications] = await Promise.all([
    Assignment.find({ user: userId, dueDate: { $gte: start, $lte: end } }).populate(
      'course',
      'name colorTag'
    ),
    Exam.find({ user: userId, date: { $gte: start, $lte: end } }).populate(
      'course',
      'name colorTag'
    ),
    Application.find({ user: userId, deadline: { $gte: start, $lte: end } }),
  ]);

  const events = [
    ...assignments.map((a) => ({
      id: String(a._id),
      title: a.title,
      date: a.dueDate,
      type: a.type,
      source: 'assignment',
      color: (a.course as { colorTag?: string })?.colorTag || '#0f766e',
    })),
    ...exams.map((e) => ({
      id: String(e._id),
      title: e.title,
      date: e.date,
      type: e.type,
      source: 'exam',
      color: '#b45309',
    })),
    ...applications.map((app) => ({
      id: String(app._id),
      title: `${app.company} deadline`,
      date: app.deadline!,
      type: 'placement',
      source: 'placement',
      color: '#1d4ed8',
    })),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  res.json({ success: true, data: { events } });
});

export const getAnalytics = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = req.user!._id;
  const [assignments, attendanceDocs, applications, subjects, semesters, courses] =
    await Promise.all([
      Assignment.find({ user: userId }),
      Attendance.find({ user: userId }),
      Application.find({ user: userId }),
      CoreSubject.find({ user: userId }),
      Semester.find({ user: userId, isArchived: false }),
      Course.find({ user: userId }),
    ]);

  const byStatus: Record<string, number> = {};
  assignments.forEach((a) => {
    byStatus[a.status] = (byStatus[a.status] || 0) + 1;
  });

  const attendanceByCourse = await Promise.all(
    attendanceDocs.map(async (a) => {
      const course = courses.find((c) => String(c._id) === String(a.course));
      return {
        courseId: String(a.course),
        courseName: course?.name || 'Course',
        percent: a.totalClasses
          ? Math.round((a.classesAttended / a.totalClasses) * 1000) / 10
          : 0,
        target: a.targetPercent,
      };
    })
  );

  const pipeline: Record<string, number> = {};
  applications.forEach((app) => {
    pipeline[app.status] = (pipeline[app.status] || 0) + 1;
  });

  const coreProgress = subjects.map((s) => ({
    name: s.name,
    percent: s.topics.length
      ? Math.round(
          (s.topics.filter((t) => t.status === 'completed').length / s.topics.length) * 100
        )
      : 0,
  }));

  const assignmentCompletion = assignments.length
    ? Math.round(
        (assignments.filter((a) => ['submitted', 'graded'].includes(a.status)).length /
          assignments.length) *
          100
      )
    : 0;

  res.json({
    success: true,
    data: {
      assignmentCompletion,
      assignmentByStatus: Object.entries(byStatus).map(([status, count]) => ({
        status,
        count,
      })),
      attendanceByCourse,
      placementPipeline: Object.entries(pipeline).map(([status, count]) => ({
        status,
        count,
      })),
      coreSubjectProgress: coreProgress,
      semesterProgress: semesters.map((s) => ({
        id: String(s._id),
        name: s.name,
        courseCount: courses.filter((c) => String(c.semester) === String(s._id)).length,
      })),
    },
  });
});

export const searchAll = asyncHandler(async (req: AuthRequest, res: Response) => {
  const q = String(req.query.q || '').trim();
  if (!q || q.length < 2) {
    res.json({
      success: true,
      data: { courses: [], assignments: [], topics: [], notes: [], companies: [] },
    });
    return;
  }

  const userId = req.user!._id;
  const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

  const [courses, assignments, subjects, notes, companies] = await Promise.all([
    Course.find({ user: userId, $or: [{ name: regex }, { code: regex }, { faculty: regex }] }).limit(
      10
    ),
    Assignment.find({ user: userId, $or: [{ title: regex }, { description: regex }] })
      .populate('course', 'name')
      .limit(10),
    CoreSubject.find({ user: userId }),
    (await import('../models/Note')).Note.find({
      user: userId,
      $or: [{ title: regex }, { content: regex }],
    }).limit(10),
    Application.find({
      user: userId,
      $or: [{ company: regex }, { role: regex }, { location: regex }],
    }).limit(10),
  ]);

  const topics = subjects.flatMap((s) =>
    s.topics
      .filter((t) => regex.test(t.title) || (t.notes && regex.test(t.notes)))
      .map((t) => ({
        subjectId: String(s._id),
        subjectName: s.name,
        topicId: String(t._id),
        title: t.title,
        status: t.status,
      }))
  );

  res.json({
    success: true,
    data: {
      courses,
      assignments,
      topics: topics.slice(0, 10),
      notes,
      companies,
    },
  });
});
