import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getDashboard } from '../services/metaService';
import type { DashboardData } from '../types/models';
import { apiError, panelClass } from '../utils/ui';

function ProgressBar({ label, value }: { label: string; value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-slate-500">{clamped}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${clamped}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="h-full rounded-full bg-teal-700 dark:bg-teal-400"
        />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getDashboard();
        setData(res.data);
      } catch (err) {
        toast.error(apiError(err, 'Failed to load dashboard'));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const progress = data?.overallProgress;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Hello {user?.name}. Here&apos;s what&apos;s coming up.
        </p>
      </div>

      {!user?.isEmailVerified ? (
        <div className="rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          Your email is not verified yet. Check your inbox (or server console in dev) for the
          verification link.
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={panelClass}
        >
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
            Upcoming Deadlines
          </h2>
          {loading ? (
            <p className="mt-3 text-sm text-slate-500">Loading…</p>
          ) : !data?.upcomingDeadlines.length ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              No upcoming deadlines in the next 30 days.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.upcomingDeadlines.map((d) => (
                <li
                  key={`${d.source}-${d.id}`}
                  className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--color-line)] pb-3 last:border-0 last:pb-0 dark:border-[var(--color-dark-line)]"
                >
                  <div>
                    <p className="font-medium">{d.title}</p>
                    <p className="text-xs text-slate-500">
                      {dayjs(d.date).format('MMM D, YYYY')} · {d.source} · {d.status}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <p
                      className={
                        d.remainingDays < 0
                          ? 'font-semibold text-red-600 dark:text-red-400'
                          : d.remainingDays <= 3
                            ? 'font-semibold text-amber-700 dark:text-amber-300'
                            : 'text-slate-600 dark:text-slate-300'
                      }
                    >
                      {d.remainingDays < 0
                        ? `${Math.abs(d.remainingDays)}d overdue`
                        : d.remainingDays === 0
                          ? 'Today'
                          : `${d.remainingDays}d left`}
                    </p>
                    <p className="text-xs capitalize text-slate-500">{d.priority}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </motion.section>

        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className={panelClass}
        >
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
            Overall Progress
          </h2>
          {loading || !progress ? (
            <p className="mt-3 text-sm text-slate-500">Loading…</p>
          ) : (
            <div className="mt-5 space-y-4">
              <ProgressBar label="Semester" value={progress.semesterCompletion} />
              <ProgressBar label="Assignments" value={progress.assignmentCompletion} />
              <ProgressBar label="Attendance" value={progress.attendanceProgress} />
              <ProgressBar label="Placement prep" value={progress.placementPrepProgress} />
              <p className="pt-2 text-xs text-slate-500">
                {progress.activeSemesters} active semester
                {progress.activeSemesters === 1 ? '' : 's'} · {progress.courseCount} courses
              </p>
            </div>
          )}
        </motion.section>
      </div>
    </div>
  );
}
