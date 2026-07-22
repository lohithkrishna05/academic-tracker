import cron from 'node-cron';
import { Types } from 'mongoose';
import { Assignment } from '../models/Assignment';
import { Exam } from '../models/Exam';
import { Application } from '../models/Application';
import { Attendance } from '../models/Attendance';
import { AttendanceRecord } from '../models/AttendanceRecord';
import { Course } from '../models/Course';
import { Notification } from '../models/Notification';
import { UserSettings } from '../models/UserSettings';
import { User } from '../models/User';
import { sendEmail } from '../services/emailService';
import { materializePendingForUser } from '../controllers/smartAttendanceController';
import { combineDateAndTime } from '../services/attendanceSmartService';
import dayjs from '../utils/dayjs';

const OFFSETS_MINUTES = [7 * 24 * 60, 3 * 24 * 60, 24 * 60, 12 * 60, 60];

async function alreadySent(
  userId: Types.ObjectId,
  relatedId: Types.ObjectId,
  title: string
): Promise<boolean> {
  const existing = await Notification.findOne({
    user: userId,
    relatedId,
    title,
    createdAt: { $gte: dayjs().subtract(1, 'day').toDate() },
  });
  return Boolean(existing);
}

async function notify(opts: {
  userId: Types.ObjectId;
  type: 'assignment' | 'exam' | 'attendance' | 'placement';
  title: string;
  message: string;
  relatedId: Types.ObjectId;
  relatedModel: string;
  link?: string;
  email?: string;
  emailEnabled?: boolean;
}) {
  if (await alreadySent(opts.userId, opts.relatedId, opts.title)) return;

  await Notification.create({
    user: opts.userId,
    type: opts.type,
    title: opts.title,
    message: opts.message,
    relatedId: opts.relatedId,
    relatedModel: opts.relatedModel,
    link: opts.link,
  });

  if (opts.emailEnabled && opts.email) {
    await sendEmail({
      to: opts.email,
      subject: opts.title,
      html: `<p>${opts.message}</p>`,
      text: opts.message,
    });
  }
}

function matchesOffset(target: Date, offsets: number[]): boolean {
  const minutesUntil = dayjs(target).diff(dayjs(), 'minute');
  return offsets.some((offset) => Math.abs(minutesUntil - offset) <= 30);
}

export async function runPendingAttendanceJob() {
  const users = await User.find();
  const now = new Date();

  for (const user of users) {
    await materializePendingForUser(
      user._id,
      dayjs().subtract(1, 'day').toDate(),
      dayjs().add(1, 'day').toDate()
    );

    const pending = await AttendanceRecord.find({
      user: user._id,
      status: 'pending',
      notifiedPending: false,
    });

    for (const record of pending) {
      const endAt = combineDateAndTime(record.date, record.endTime);
      const minutesAfter = dayjs(now).diff(dayjs(endAt), 'minute');
      // Notify ~10–15 minutes after class end
      if (minutesAfter < 10 || minutesAfter > 20) continue;

      const course = await Course.findById(record.course);
      await notify({
        userId: user._id as Types.ObjectId,
        type: 'attendance',
        title: `Mark attendance: ${course?.name || 'Class'}`,
        message: `Did today's ${record.startTime}–${record.endTime} class happen? Mark conducted/attended.`,
        relatedId: record._id as Types.ObjectId,
        relatedModel: 'AttendanceRecord',
        link: '/attendance',
        email: user.email,
        emailEnabled: true,
      });
      record.notifiedPending = true;
      await record.save();
    }
  }
}

export async function runReminderJob() {
  const settingsList = await UserSettings.find();
  for (const settings of settingsList) {
    const user = await User.findById(settings.user);
    if (!user) continue;
    const userId = user._id as Types.ObjectId;

    const assignOffsets = settings.reminderOffsetsMinutes?.assignment || OFFSETS_MINUTES;
    const examOffsets = settings.reminderOffsetsMinutes?.exam || OFFSETS_MINUTES;
    const placementOffsets = settings.reminderOffsetsMinutes?.placement || OFFSETS_MINUTES;

    const assignments = await Assignment.find({
      user: userId,
      status: { $in: ['todo', 'in_progress'] },
      dueDate: { $gte: new Date(), $lte: dayjs().add(8, 'day').toDate() },
    });

    for (const a of assignments) {
      if (!matchesOffset(a.dueDate, assignOffsets)) continue;
      await notify({
        userId,
        type: 'assignment',
        title: `Assignment reminder: ${a.title}`,
        message: `Due on ${new Date(a.dueDate).toLocaleString()}`,
        relatedId: a._id as Types.ObjectId,
        relatedModel: 'Assignment',
        link: `/courses/${a.course}`,
        email: user.email,
        emailEnabled: settings.emailNotifications,
      });
    }

    const exams = await Exam.find({
      user: userId,
      status: 'upcoming',
      date: { $gte: new Date(), $lte: dayjs().add(8, 'day').toDate() },
    });

    for (const e of exams) {
      if (!matchesOffset(e.date, examOffsets)) continue;
      await notify({
        userId,
        type: 'exam',
        title: `Exam reminder: ${e.title}`,
        message: `Scheduled on ${new Date(e.date).toLocaleString()}`,
        relatedId: e._id as Types.ObjectId,
        relatedModel: 'Exam',
        link: `/courses/${e.course}`,
        email: user.email,
        emailEnabled: settings.emailNotifications,
      });
    }

    const apps = await Application.find({
      user: userId,
      deadline: { $gte: new Date(), $lte: dayjs().add(8, 'day').toDate() },
      status: { $nin: ['joined', 'rejected'] },
    });

    for (const app of apps) {
      if (!app.deadline || !matchesOffset(app.deadline, placementOffsets)) continue;
      await notify({
        userId,
        type: 'placement',
        title: `Placement deadline: ${app.company}`,
        message: `${app.role} closes on ${new Date(app.deadline).toLocaleString()}`,
        relatedId: app._id as Types.ObjectId,
        relatedModel: 'Application',
        link: '/placement',
        email: user.email,
        emailEnabled: settings.emailNotifications,
      });
    }

    const attendanceDocs = await Attendance.find({ user: userId });
    for (const att of attendanceDocs) {
      if (!att.totalClasses) continue;
      const percent = (att.classesAttended / att.totalClasses) * 100;
      if (percent >= att.targetPercent) continue;
      const course = await Course.findById(att.course);
      await notify({
        userId,
        type: 'attendance',
        title: `Attendance warning: ${course?.name || 'Course'}`,
        message: `Current attendance is ${percent.toFixed(1)}% (target ${att.targetPercent}%).`,
        relatedId: att._id as Types.ObjectId,
        relatedModel: 'Attendance',
        link: course ? `/courses/${course._id}` : undefined,
        email: user.email,
        emailEnabled: settings.emailNotifications,
      });
    }
  }
}

export function startReminderJobs() {
  cron.schedule('0 * * * *', () => {
    runReminderJob().catch((err) => console.error('Reminder job failed', err));
  });
  // Every 5 minutes: pending class mark reminders
  cron.schedule('*/5 * * * *', () => {
    runPendingAttendanceJob().catch((err) =>
      console.error('Pending attendance job failed', err)
    );
  });
  console.log('Reminder cron scheduled (hourly + 5min attendance)');
}
