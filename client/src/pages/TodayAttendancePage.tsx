import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { getTodayClasses, markClass } from '../services/attendanceService';
import type { AttendanceRecord } from '../types/models';
import { apiError, btnGhost, btnPrimary, panelClass } from '../utils/ui';

type TodayItem = {
  record: AttendanceRecord;
  course: { _id: string; name: string; code?: string; colorTag?: string } | null;
  faculty?: string;
  room?: string;
};

export default function TodayAttendancePage() {
  const [items, setItems] = useState<TodayItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getTodayClasses();
      setItems(res.data.classes as TodayItem[]);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load today\'s classes'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const respond = async (id: string, conducted: boolean, attended?: boolean) => {
    setBusyId(id);
    try {
      await markClass(id, { conducted, attended });
      toast.success('Attendance saved');
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not save'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Today&apos;s Attendance</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          {dayjs().format('dddd, D MMM YYYY')} — mark each class after it ends.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading timetable…</p>
      ) : !items.length ? (
        <div className={panelClass}>
          <p className="text-sm text-slate-500">
            No classes scheduled for today. Add a timetable under a semester first.
          </p>
          <Link to="/semesters" className={`${btnPrimary} mt-4 inline-flex`}>
            Go to Semesters
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map(({ record, course, faculty, room }) => (
            <div key={record._id} className={panelClass}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold" style={{ color: course?.colorTag || undefined }}>
                    {course?.name || 'Course'}
                  </p>
                  <p className="text-sm text-slate-500">
                    {record.startTime}–{record.endTime}
                    {faculty ? ` · ${faculty}` : ''}
                    {room ? ` · ${room}` : ''}
                  </p>
                  <p className="mt-1 text-xs uppercase tracking-wide text-slate-400">
                    Status: {record.status}
                  </p>
                </div>
                {course?._id ? (
                  <Link to={`/courses/${course._id}`} className={btnGhost}>
                    Course
                  </Link>
                ) : null}
              </div>

              {record.status === 'pending' ? (
                <div className="mt-4 space-y-3">
                  <p className="text-sm font-medium">Was this class conducted?</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === record._id}
                      className={btnPrimary}
                      onClick={() => respond(record._id, true, true)}
                    >
                      Yes, I attended
                    </button>
                    <button
                      type="button"
                      disabled={busyId === record._id}
                      className={btnGhost}
                      onClick={() => respond(record._id, true, false)}
                    >
                      Yes, but I missed
                    </button>
                    <button
                      type="button"
                      disabled={busyId === record._id}
                      className={btnGhost}
                      onClick={() => respond(record._id, false)}
                    >
                      Not conducted
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-sm text-teal-700 dark:text-teal-300">Already marked.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
