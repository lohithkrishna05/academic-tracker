import { useCallback, useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  addExtraClass,
  getAttendanceHistory,
  getAttendanceTrends,
  getCourseSmartAttendance,
  updateAttendanceTarget,
} from '../services/attendanceService';
import type { AttendanceRecord, AttendanceSummary } from '../types/models';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';

const statusColor: Record<string, string> = {
  present: 'bg-emerald-500',
  absent: 'bg-red-500',
  pending: 'bg-slate-300',
  cancelled: 'bg-slate-400',
  holiday: 'bg-amber-400',
  extra: 'bg-blue-500',
};

export default function SmartAttendancePanel({ courseId }: { courseId: string }) {
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [insights, setInsights] = useState<string[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [monthRecords, setMonthRecords] = useState<AttendanceRecord[]>([]);
  const [trend, setTrend] = useState<{ date: string; percent: number }[]>([]);
  const [target, setTarget] = useState(75);
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'));
  const [extraTime, setExtraTime] = useState({ startTime: '16:00', endTime: '17:00' });

  const load = useCallback(async () => {
    try {
      const [smart, hist, trends] = await Promise.all([
        getCourseSmartAttendance(courseId),
        getAttendanceHistory(courseId, month),
        getAttendanceTrends(courseId),
      ]);
      setSummary(smart.data.summary);
      setInsights(smart.data.insights);
      setRecords(smart.data.records);
      setTarget(smart.data.summary.targetPercent);
      setMonthRecords(hist.data.records);
      setTrend(trends.data.trend);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load smart attendance'));
    }
  }, [courseId, month]);

  useEffect(() => {
    void load();
  }, [load]);

  const calendarDays = useMemo(() => {
    const start = dayjs(`${month}-01`);
    const daysInMonth = start.daysInMonth();
    const byDate: Record<string, AttendanceRecord[]> = {};
    monthRecords.forEach((r) => {
      const key = dayjs(r.date).format('YYYY-MM-DD');
      byDate[key] = byDate[key] || [];
      byDate[key].push(r);
    });
    return Array.from({ length: daysInMonth }, (_, i) => {
      const d = start.date(i + 1);
      const key = d.format('YYYY-MM-DD');
      return { date: key, day: i + 1, records: byDate[key] || [] };
    });
  }, [month, monthRecords]);

  const saveTarget = async () => {
    try {
      const res = await updateAttendanceTarget(courseId, target);
      setSummary(res.data.summary);
      toast.success('Target updated');
    } catch (err) {
      toast.error(apiError(err, 'Could not update target'));
    }
  };

  const onExtra = async () => {
    try {
      await addExtraClass({
        courseId,
        date: dayjs().format('YYYY-MM-DD'),
        startTime: extraTime.startTime,
        endTime: extraTime.endTime,
        attended: true,
      });
      toast.success('Extra class added');
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not add extra class'));
    }
  };

  const riskClass =
    summary?.risk === 'safe'
      ? 'text-emerald-700 dark:text-emerald-300'
      : summary?.risk === 'warning'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-red-700 dark:text-red-300';

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={panelClass}>
          <p className="text-xs uppercase tracking-wide text-slate-500">Attendance</p>
          <p className="mt-1 text-3xl font-semibold">{summary?.percent ?? 0}%</p>
          <p className={`text-sm font-medium capitalize ${riskClass}`}>{summary?.risk || '—'}</p>
        </div>
        <div className={panelClass}>
          <p className="text-xs uppercase tracking-wide text-slate-500">Present / Absent</p>
          <p className="mt-1 text-2xl font-semibold">
            {summary?.present ?? 0} / {summary?.absent ?? 0}
          </p>
          <p className="text-sm text-slate-500">Conducted {summary?.conducted ?? 0}</p>
        </div>
        <div className={panelClass}>
          <p className="text-xs uppercase tracking-wide text-slate-500">Need next</p>
          <p className="mt-1 text-2xl font-semibold">{summary?.needNextN ?? 0}</p>
          <p className="text-sm text-slate-500">to hit target {summary?.targetPercent ?? 75}%</p>
        </div>
        <div className={panelClass}>
          <p className="text-xs uppercase tracking-wide text-slate-500">Can skip</p>
          <p className="mt-1 text-2xl font-semibold">{summary?.skipCapacity ?? 0}</p>
          <p className="text-sm text-slate-500">while staying on target</p>
        </div>
      </div>

      <div className={panelClass}>
        <h3 className="font-semibold">Insights</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
          {insights.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <div>
            <label className="mb-1 block text-xs text-slate-500">Target %</label>
            <input
              type="number"
              min={0}
              max={100}
              className={inputClass}
              value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
            />
          </div>
          <button type="button" className={btnPrimary} onClick={() => void saveTarget()}>
            Save target
          </button>
        </div>
      </div>

      <div className={panelClass}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Attendance calendar</h3>
          <input
            type="month"
            className={inputClass}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>
        <div className="mb-3 flex flex-wrap gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Present</span>
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-red-500" /> Absent</span>
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Holiday</span>
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Extra</span>
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-slate-300" /> No/Pending</span>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {calendarDays.map((d) => {
            const top = d.records[0];
            const color = top ? statusColor[top.status] || 'bg-slate-200' : 'bg-slate-100 dark:bg-slate-800';
            return (
              <div key={d.date} className="rounded-lg border border-[var(--color-line)] p-1 dark:border-[var(--color-dark-line)]" title={d.records.map((r) => r.status).join(', ')}>
                <div className="font-medium">{d.day}</div>
                <div className={`mx-auto mt-1 h-2 w-2 rounded-full ${color}`} />
              </div>
            );
          })}
        </div>
      </div>

      <div className={panelClass}>
        <h3 className="mb-3 font-semibold">Trend</h3>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="date" hide />
              <YAxis domain={[0, 100]} />
              <Tooltip />
              <Line type="monotone" dataKey="percent" stroke="#0f766e" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className={panelClass}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">History</h3>
          <div className="flex flex-wrap items-end gap-2">
            <input
              type="time"
              className={inputClass}
              value={extraTime.startTime}
              onChange={(e) => setExtraTime((s) => ({ ...s, startTime: e.target.value }))}
            />
            <input
              type="time"
              className={inputClass}
              value={extraTime.endTime}
              onChange={(e) => setExtraTime((s) => ({ ...s, endTime: e.target.value }))}
            />
            <button type="button" className={btnGhost} onClick={() => void onExtra()}>
              Add extra class
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {records.slice(0, 40).map((r) => (
                <tr key={r._id} className="border-t border-[var(--color-line)] dark:border-[var(--color-dark-line)]">
                  <td className="py-2 pr-3">{dayjs(r.date).format('D MMM YYYY')}</td>
                  <td className="py-2 pr-3">
                    {r.startTime}–{r.endTime}
                  </td>
                  <td className="py-2 pr-3 capitalize">{r.status}</td>
                  <td className="py-2">{r.note || (r.isExtra ? 'Extra' : '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
