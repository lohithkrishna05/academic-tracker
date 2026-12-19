import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { HiOutlineSparkles } from 'react-icons/hi2';
import {
  analyzeTimetable,
  getTimetableAiStatus,
  importTimetable,
  listTimetables,
  type DetectedSlot,
  type DetectedSubject,
} from '../services/attendanceService';
import { useSelectedSemester } from '../hooks/useSelectedSemester';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.heic,.csv,image/*,application/pdf,text/csv';

type ReviewSubject = DetectedSubject & { include: boolean };

interface Props {
  /** When set, the assistant adds to this semester and hides the semester picker. */
  semesterId?: string;
  semesterName?: string;
  onImported?: () => void;
  /** Called after the assistant creates a semester, so the page can refresh its own list. */
  onSemesterCreated?: () => void;
}

export default function TimetableAssistant({
  semesterId,
  semesterName,
  onImported,
  onSemesterCreated,
}: Props) {
  const picker = useSelectedSemester();
  const fixed = Boolean(semesterId);
  const targetId = semesterId ?? picker.selectedId;
  const targetName = semesterName ?? picker.selected?.name ?? '';

  const [configured, setConfigured] = useState<boolean | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [subjects, setSubjects] = useState<ReviewSubject[] | null>(null);
  const [slots, setSlots] = useState<DetectedSlot[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [effectiveFrom, setEffectiveFrom] = useState(dayjs().format('YYYY-MM-DD'));
  const [hasTimetable, setHasTimetable] = useState(false);
  const [newSemester, setNewSemester] = useState('');
  const [creatingSemester, setCreatingSemester] = useState(false);
  const [done, setDone] = useState<{ message: string; semesterId: string } | null>(null);

  useEffect(() => {
    let active = true;
    getTimetableAiStatus()
      .then((res) => active && setConfigured(res.data.configured))
      .catch(() => active && setConfigured(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!targetId) {
      setHasTimetable(false);
      return;
    }
    let active = true;
    listTimetables(targetId)
      .then((res) => active && setHasTimetable((res.data.timetables ?? []).some((t) => t.isActive)))
      .catch(() => active && setHasTimetable(false));
    return () => {
      active = false;
    };
  }, [targetId, done]);

  const classesBySubject = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of slots) counts[s.subjectKey] = (counts[s.subjectKey] ?? 0) + 1;
    return counts;
  }, [slots]);

  const nameByKey = useMemo(
    () => Object.fromEntries((subjects ?? []).map((s) => [s.key, s])),
    [subjects]
  );

  const includedSlots = slots.filter((s) => nameByKey[s.subjectKey]?.include);
  const includedCount = (subjects ?? []).filter((s) => s.include && s.name.trim()).length;

  const reset = () => {
    setSubjects(null);
    setSlots([]);
    setWarnings([]);
    setFile(null);
    setInputKey((k) => k + 1);
  };

  const onAnalyze = async () => {
    if (!file) return;
    setAnalyzing(true);
    setDone(null);
    try {
      const res = await analyzeTimetable(file);
      setSubjects(res.data.subjects.map((s) => ({ ...s, include: true })));
      setSlots(res.data.slots);
      setWarnings(res.data.warnings ?? []);
    } catch (err) {
      toast.error(apiError(err, 'Could not analyse this timetable'));
    } finally {
      setAnalyzing(false);
    }
  };

  const onCreateSemester = async () => {
    const name = newSemester.trim();
    if (!name) return;
    setCreatingSemester(true);
    try {
      await picker.create(name);
      setNewSemester('');
      onSemesterCreated?.();
      toast.success(`Semester "${name}" created`);
    } catch (err) {
      toast.error(apiError(err, 'Could not create semester'));
    } finally {
      setCreatingSemester(false);
    }
  };

  const onImport = async () => {
    if (!targetId || !subjects) return;
    setImporting(true);
    try {
      const res = await importTimetable({
        semesterId: targetId,
        effectiveFrom,
        sourceType: file?.type === 'application/pdf' ? 'pdf' : 'image',
        subjects: subjects.map((s) => ({ ...s, name: s.name.trim(), code: s.code.trim() })),
        slots,
      });
      setDone({ message: res.message || 'Timetable added', semesterId: targetId });
      toast.success(res.message || 'Timetable added');
      reset();
      onImported?.();
    } catch (err) {
      toast.error(apiError(err, 'Could not add the timetable'));
    } finally {
      setImporting(false);
    }
  };

  const updateSubject = (key: string, patch: Partial<ReviewSubject>) =>
    setSubjects((prev) => (prev ?? []).map((s) => (s.key === key ? { ...s, ...patch } : s)));

  return (
    <section className={panelClass}>
      <div className="flex items-center gap-2">
        <HiOutlineSparkles className="h-5 w-5 text-teal-700 dark:text-teal-300" />
        <h2 className="font-semibold">Timetable assistant</h2>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Upload a photo, screenshot, PDF or CSV of your timetable. The assistant finds the subjects
        and class times, you check them, and they are added to the semester and to attendance.
      </p>

      {configured === false ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          The assistant isn&apos;t set up on the server yet. Add <code>GEMINI_API_KEY</code> to the
          server&apos;s environment and restart it. You can still add classes by hand on the
          timetable page.
        </p>
      ) : null}

      {!fixed ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500" htmlFor="ai-semester">
              Semester
            </label>
            <select
              id="ai-semester"
              className={inputClass}
              value={picker.selectedId ?? ''}
              disabled={picker.loading || !picker.semesters.length}
              onChange={(e) => picker.select(e.target.value)}
            >
              {!picker.semesters.length ? <option value="">No semesters yet</option> : null}
              {picker.semesters.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500" htmlFor="ai-new-semester">
              Or create one
            </label>
            <div className="flex gap-2">
              <input
                id="ai-new-semester"
                className={inputClass}
                placeholder="e.g. Semester 5"
                value={newSemester}
                maxLength={100}
                onChange={(e) => setNewSemester(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void onCreateSemester();
                  }
                }}
              />
              <button
                type="button"
                className={btnGhost}
                disabled={creatingSemester || !newSemester.trim()}
                onClick={() => void onCreateSemester()}
              >
                Create
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {!subjects ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            key={inputKey}
            type="file"
            accept={ACCEPT}
            className="max-w-full text-sm"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            className={btnPrimary}
            disabled={!file || analyzing || configured !== true || !targetId}
            onClick={() => void onAnalyze()}
          >
            {analyzing ? 'Reading timetable…' : 'Analyse timetable'}
          </button>
          {!targetId && !picker.loading ? (
            <span className="text-sm text-slate-500">Create a semester first.</span>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {warnings.map((w) => (
            <p key={w} className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {w}
            </p>
          ))}

          <div>
            <h3 className="text-sm font-semibold">
              Subjects found ({subjects.length}) · untick any you don&apos;t want
            </h3>
            <div className="mt-2 space-y-2">
              {subjects.map((s) => (
                <div
                  key={s.key}
                  className={`grid items-center gap-2 rounded-lg border border-[var(--color-line)] p-2 dark:border-[var(--color-dark-line)] sm:grid-cols-[auto_1fr_8rem_auto] ${
                    s.include ? '' : 'opacity-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={s.include}
                    aria-label={`Include ${s.name}`}
                    onChange={(e) => updateSubject(s.key, { include: e.target.checked })}
                  />
                  <input
                    className={inputClass}
                    value={s.name}
                    maxLength={120}
                    aria-label="Subject name"
                    onChange={(e) => updateSubject(s.key, { name: e.target.value })}
                  />
                  <input
                    className={`${inputClass} uppercase`}
                    value={s.code}
                    maxLength={40}
                    placeholder="Code"
                    aria-label="Subject code"
                    onChange={(e) => updateSubject(s.key, { code: e.target.value })}
                  />
                  <span className="text-xs text-slate-500">
                    {classesBySubject[s.key] ?? 0} class{(classesBySubject[s.key] ?? 0) === 1 ? '' : 'es'}/week
                    {s.credits ? ` · ${s.credits} credits` : ''}
                    {s.faculty ? ` · ${s.faculty}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold">Weekly classes ({includedSlots.length})</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {DAYS.map((day, idx) => {
                const daySlots = includedSlots.filter((s) => s.dayOfWeek === idx);
                if (!daySlots.length) return null;
                return (
                  <div key={day} className="rounded-lg border border-[var(--color-line)] p-2 text-sm dark:border-[var(--color-dark-line)]">
                    <p className="font-medium">{day}</p>
                    <ul className="mt-1 space-y-0.5 text-slate-600 dark:text-slate-300">
                      {daySlots.map((s, i) => (
                        <li key={`${s.startTime}-${s.subjectKey}-${i}`}>
                          {s.startTime}–{s.endTime} · {nameByKey[s.subjectKey]?.name || '—'}
                          {s.room ? ` · ${s.room}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            {!includedSlots.length ? (
              <p className="mt-2 text-sm text-slate-500">
                No class times to add. The subjects will be added without a timetable.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            {includedSlots.length ? (
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500" htmlFor="ai-effective">
                  Classes start from
                </label>
                <input
                  id="ai-effective"
                  type="date"
                  className={inputClass}
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                />
              </div>
            ) : null}
            <button
              type="button"
              className={btnPrimary}
              disabled={importing || !includedCount || !targetId}
              onClick={() => void onImport()}
            >
              {importing
                ? 'Adding…'
                : `Add ${includedCount} subject${includedCount === 1 ? '' : 's'} to ${targetName || 'semester'}`}
            </button>
            <button type="button" className={btnGhost} disabled={importing} onClick={reset}>
              Start over
            </button>
          </div>
          {hasTimetable && includedSlots.length ? (
            <p className="text-xs text-slate-500">
              {targetName || 'This semester'} already has a timetable. This becomes the new version
              from the date above; attendance you already marked is kept.
            </p>
          ) : null}
        </div>
      )}

      {done ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900 dark:bg-teal-950/40 dark:text-teal-100">
          <span>{done.message}.</span>
          <Link className="font-medium underline" to={`/semesters/${done.semesterId}`}>
            View subjects
          </Link>
          <Link className="font-medium underline" to={`/semesters/${done.semesterId}/timetable`}>
            View timetable
          </Link>
          <Link className="font-medium underline" to="/attendance">
            Today&apos;s attendance
          </Link>
        </div>
      ) : null}
    </section>
  );
}
