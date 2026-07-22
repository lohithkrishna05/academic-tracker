import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getAnalytics } from '../services/metaService';
import type { AnalyticsData } from '../types/models';
import { apiError, panelClass } from '../utils/ui';

const TEAL = ['#0f766e', '#0d9488', '#14b8a6', '#2dd4bf', '#5eead4', '#99f6e4', '#ccfbf1'];

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getAnalytics();
        setData(res.data);
      } catch (err) {
        toast.error(apiError(err, 'Failed to load analytics'));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  if (loading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!data) return <p className="text-sm text-slate-500">No analytics data.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Analytics</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Assignment completion: <strong>{data.assignmentCompletion}%</strong>
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={panelClass}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
            Assignments by status
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.assignmentByStatus}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label
                >
                  {data.assignmentByStatus.map((_, i) => (
                    <Cell key={i} fill={TEAL[i % TEAL.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={panelClass}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
            Attendance by course
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.attendanceByCourse}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="courseName" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Bar dataKey="percent" name="Attendance %" fill="#0f766e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="target" name="Target %" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={panelClass}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
            Placement pipeline
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.placementPipeline}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={panelClass}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
            Core subject progress
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.coreSubjectProgress} layout="vertical" margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis type="number" domain={[0, 100]} />
                <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="percent" fill="#14b8a6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={`${panelClass} lg:col-span-2`}>
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
            Semesters
          </h2>
          {data.semesterProgress.length === 0 ? (
            <p className="text-sm text-slate-500">No active semesters.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.semesterProgress.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-[var(--color-line)] p-4 dark:border-[var(--color-dark-line)]"
                >
                  <p className="font-medium">{s.name}</p>
                  <p className="mt-1 text-sm text-slate-500">{s.courseCount} courses</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
