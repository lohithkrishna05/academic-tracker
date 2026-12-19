import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import type { Course, Timetable, TimetableEntry } from '../types/models';
import { listCourses } from '../services/courseService';
import {
  createTimetable,
  listHolidays,
  listTimetables,
  createHoliday,
  deleteHoliday,
  updateTimetableEntries,
} from '../services/attendanceService';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';
import TimetableAssistant from '../components/TimetableAssistant';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const entrySchema = z.object({
  dayOfWeek: z.number().min(0).max(6),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  course: z.string().min(1),
  faculty: z.string().optional(),
  room: z.string().optional(),
});

type EntryValues = z.infer<typeof entrySchema>;

export default function TimetablePage() {
  const { semesterId } = useParams<{ semesterId: string }>();
  const [courses, setCourses] = useState<Course[]>([]);
  const [timetables, setTimetables] = useState<Timetable[]>([]);
  const [active, setActive] = useState<Timetable | null>(null);
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [effectiveFrom, setEffectiveFrom] = useState(dayjs().format('YYYY-MM-DD'));
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [holidays, setHolidays] = useState<{ _id: string; name: string; date: string }[]>([]);
  const [file, setFile] = useState<File | null>(null);

  const form = useForm<EntryValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: {
      dayOfWeek: 1,
      startTime: '09:00',
      endTime: '10:00',
      course: '',
      faculty: '',
      room: '',
    },
  });

  const courseMap = useMemo(
    () => Object.fromEntries(courses.map((c) => [c._id, c])),
    [courses]
  );

  const load = async () => {
    if (!semesterId) return;
    try {
      const [cRes, tRes, hRes] = await Promise.all([
        listCourses(semesterId),
        listTimetables(semesterId),
        listHolidays(semesterId),
      ]);
      setCourses(cRes.data.courses);
      setTimetables(tRes.data.timetables);
      setHolidays(hRes.data.holidays);
      const latest = tRes.data.timetables[0] || null;
      setActive(latest);
      setEntries(latest?.entries || []);
      if (latest) setEffectiveFrom(dayjs(latest.effectiveFrom).format('YYYY-MM-DD'));
    } catch (err) {
      toast.error(apiError(err, 'Failed to load timetable'));
    }
  };

  useEffect(() => {
    void load();
  }, [semesterId]);

  const onCreateVersion = async () => {
    if (!semesterId) return;
    try {
      const fd = new FormData();
      fd.append('semester', semesterId);
      fd.append('effectiveFrom', effectiveFrom);
      fd.append(
        'sourceType',
        file
          ? file.type.includes('sheet') ||
            file.name.endsWith('.xlsx') ||
            file.name.endsWith('.xls')
            ? 'excel'
            : file.type.startsWith('image')
              ? 'image'
              : 'pdf'
          : 'manual'
      );
      fd.append('entries', JSON.stringify(entries));
      if (file) fd.append('file', file);
      const res = await createTimetable(fd);
      toast.success(`Timetable v${res.data.timetable.version} created`);
      setFile(null);
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not create timetable'));
    }
  };

  const onAddEntry = (values: EntryValues) => {
    setEntries((prev) => [...prev, values]);
    form.reset({ ...values, startTime: '10:00', endTime: '11:00' });
  };

  const onSaveEntries = async () => {
    if (!active) {
      await onCreateVersion();
      return;
    }
    try {
      await updateTimetableEntries(active._id, {
        entries,
        effectiveFrom,
      });
      toast.success('Timetable updated');
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Update failed'));
    }
  };

  const onAddHoliday = async () => {
    if (!semesterId || !holidayName) return;
    try {
      await createHoliday({
        name: holidayName,
        date: holidayDate,
        type: 'college',
        semester: semesterId,
      });
      setHolidayName('');
      toast.success('Holiday added');
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not add holiday'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Timetable</h1>
          <p className="mt-1 text-sm text-slate-500">
            Versioned weekly schedule. New versions apply from the effective date onward.
          </p>
        </div>
        <Link to={`/semesters/${semesterId}`} className={btnGhost}>
          Back to semester
        </Link>
      </div>

      {semesterId ? (
        <TimetableAssistant semesterId={semesterId} onImported={() => void load()} />
      ) : null}

      <section className={panelClass}>
        <h2 className="font-semibold">Versions</h2>
        <div className="mt-3 space-y-2">
          {timetables.map((t) => (
            <button
              key={t._id}
              type="button"
              onClick={() => {
                setActive(t);
                setEntries(t.entries);
                setEffectiveFrom(dayjs(t.effectiveFrom).format('YYYY-MM-DD'));
              }}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm ${
                active?._id === t._id
                  ? 'border-teal-600 bg-teal-50 dark:border-teal-400 dark:bg-teal-950/40'
                  : 'border-[var(--color-line)] dark:border-[var(--color-dark-line)]'
              }`}
            >
              <span>
                v{t.version} · {t.sourceType || t.source}
              </span>
              <span className="text-slate-500">
                from {dayjs(t.effectiveFrom).format('D MMM YYYY')}
                {t.effectiveTo ? ` → ${dayjs(t.effectiveTo).format('D MMM YYYY')}` : ''}
              </span>
            </button>
          ))}
          {!timetables.length ? (
            <p className="text-sm text-slate-500">No timetable yet — add entries and create v1.</p>
          ) : null}
        </div>
      </section>

      <section className={panelClass}>
        <h2 className="font-semibold">Weekly entries</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-2 pr-3">Day</th>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Course</th>
                <th className="py-2 pr-3">Faculty</th>
                <th className="py-2">Room</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {entries.map((e, idx) => (
                <tr key={`${e.dayOfWeek}-${e.startTime}-${idx}`} className="border-t border-[var(--color-line)] dark:border-[var(--color-dark-line)]">
                  <td className="py-2 pr-3">{DAYS[e.dayOfWeek]}</td>
                  <td className="py-2 pr-3">
                    {e.startTime}–{e.endTime}
                  </td>
                  <td className="py-2 pr-3">{courseMap[e.course]?.name || e.course}</td>
                  <td className="py-2 pr-3">{e.faculty || '—'}</td>
                  <td className="py-2">{e.room || '—'}</td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      className="text-red-600"
                      onClick={() => setEntries((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form className="mt-4 grid gap-3 sm:grid-cols-3" onSubmit={form.handleSubmit(onAddEntry)}>
          <select className={inputClass} {...form.register('dayOfWeek', { valueAsNumber: true })}>
            {DAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
          <input type="time" className={inputClass} {...form.register('startTime')} />
          <input type="time" className={inputClass} {...form.register('endTime')} />
          <select className={inputClass} {...form.register('course')}>
            <option value="">Select course</option>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
          <input placeholder="Faculty" className={inputClass} {...form.register('faculty')} />
          <input placeholder="Room" className={inputClass} {...form.register('room')} />
          <button type="submit" className={btnGhost}>
            Add row
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
              Effective from
            </label>
            <input
              type="date"
              className={inputClass}
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
              Optional upload (PDF/Image/Excel)
            </label>
            <input
              type="file"
              accept=".pdf,image/*,.xlsx,.xls,.csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>
          <button type="button" className={btnPrimary} onClick={() => void onSaveEntries()}>
            {active ? 'Save current version' : 'Create timetable'}
          </button>
          {active ? (
            <button type="button" className={btnGhost} onClick={() => void onCreateVersion()}>
              Publish as new version
            </button>
          ) : null}
        </div>
      </section>

      <section className={panelClass}>
        <h2 className="font-semibold">Holidays</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            className={inputClass}
            placeholder="Holiday name"
            value={holidayName}
            onChange={(e) => setHolidayName(e.target.value)}
          />
          <input
            type="date"
            className={inputClass}
            value={holidayDate}
            onChange={(e) => setHolidayDate(e.target.value)}
          />
          <button type="button" className={btnPrimary} onClick={() => void onAddHoliday()}>
            Add
          </button>
        </div>
        <ul className="mt-3 space-y-2 text-sm">
          {holidays.map((h) => (
            <li key={h._id} className="flex items-center justify-between">
              <span>
                {dayjs(h.date).format('D MMM YYYY')} — {h.name}
              </span>
              <button
                type="button"
                className="text-red-600"
                onClick={async () => {
                  await deleteHoliday(h._id);
                  await load();
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
