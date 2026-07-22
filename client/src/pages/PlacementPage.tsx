import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import type { Application, PipelineStatus } from '../types/models';
import {
  addInterviewNote,
  createApplication,
  deleteApplication,
  listApplications,
  updateApplication,
} from '../services/applicationService';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';

const STATUSES: PipelineStatus[] = [
  'wishlist',
  'applied',
  'oa',
  'interview',
  'hr',
  'offer',
  'joined',
  'rejected',
];

const appSchema = z.object({
  company: z.string().min(1).max(120),
  role: z.string().min(1).max(120),
  packageLpa: z.number().min(0).optional(),
  location: z.string().max(120).optional(),
  eligibility: z.string().max(1000).optional(),
  applyLink: z.string().max(500).optional(),
  deadline: z.string().optional(),
  status: z.enum([
    'wishlist',
    'applied',
    'oa',
    'interview',
    'hr',
    'offer',
    'joined',
    'rejected',
  ]),
  notes: z.string().optional(),
  resumeNotes: z.string().optional(),
  atsScore: z.number().min(0).max(100).optional(),
});

const noteSchema = z.object({
  date: z.string().optional(),
  questionsAsked: z.string().optional(),
  mistakes: z.string().optional(),
  learning: z.string().optional(),
  resources: z.string().optional(),
});

type AppValues = z.infer<typeof appSchema>;
type NoteValues = z.infer<typeof noteSchema>;

export default function PlacementPage() {
  const [apps, setApps] = useState<Application[]>([]);
  const [filter, setFilter] = useState<PipelineStatus | 'all'>('all');
  const [editing, setEditing] = useState<Application | null>(null);
  const [noteTarget, setNoteTarget] = useState<Application | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const form = useForm<AppValues>({
    resolver: zodResolver(appSchema),
    defaultValues: {
      company: '',
      role: '',
      packageLpa: undefined,
      location: '',
      eligibility: '',
      applyLink: '',
      deadline: '',
      status: 'wishlist',
      notes: '',
      resumeNotes: '',
      atsScore: undefined,
    },
  });

  const noteForm = useForm<NoteValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: {
      date: dayjs().format('YYYY-MM-DD'),
      questionsAsked: '',
      mistakes: '',
      learning: '',
      resources: '',
    },
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await listApplications();
      setApps(res.data.applications);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load applications'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(
    () => (filter === 'all' ? apps : apps.filter((a) => a.status === filter)),
    [apps, filter]
  );

  const byStatus = useMemo(() => {
    const map: Record<string, number> = {};
    STATUSES.forEach((s) => {
      map[s] = apps.filter((a) => a.status === s).length;
    });
    return map;
  }, [apps]);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      company: '',
      role: '',
      packageLpa: undefined,
      location: '',
      eligibility: '',
      applyLink: '',
      deadline: '',
      status: 'wishlist',
      notes: '',
      resumeNotes: '',
      atsScore: undefined,
    });
    setModalOpen(true);
  };

  const openEdit = (a: Application) => {
    setEditing(a);
    form.reset({
      company: a.company,
      role: a.role,
      packageLpa: a.packageLpa,
      location: a.location || '',
      eligibility: a.eligibility || '',
      applyLink: a.applyLink || '',
      deadline: a.deadline ? dayjs(a.deadline).format('YYYY-MM-DD') : '',
      status: a.status,
      notes: a.notes || '',
      resumeNotes: a.resumeNotes || '',
      atsScore: a.atsScore,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: AppValues) => {
    const payload = {
      company: values.company,
      role: values.role,
      packageLpa: values.packageLpa,
      location: values.location || undefined,
      eligibility: values.eligibility || undefined,
      applyLink: values.applyLink || undefined,
      deadline: values.deadline || undefined,
      status: values.status,
      notes: values.notes || undefined,
      resumeNotes: values.resumeNotes || undefined,
      atsScore: values.atsScore,
    };
    try {
      if (editing) {
        await updateApplication(editing._id, payload);
        toast.success('Application updated');
      } else {
        await createApplication(payload);
        toast.success('Application created');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Save failed'));
    }
  };

  const onNote = async (values: NoteValues) => {
    if (!noteTarget) return;
    try {
      await addInterviewNote(noteTarget._id, values);
      toast.success('Interview note added');
      setNoteTarget(null);
      noteForm.reset({
        date: dayjs().format('YYYY-MM-DD'),
        questionsAsked: '',
        mistakes: '',
        learning: '',
        resources: '',
      });
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not add note'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Placement</h1>
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            Track applications through the hiring pipeline.
          </p>
        </div>
        <button type="button" className={btnPrimary} onClick={openCreate}>
          New application
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={filter === 'all' ? btnPrimary : btnGhost}
          onClick={() => setFilter('all')}
        >
          All ({apps.length})
        </button>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            className={filter === s ? btnPrimary : btnGhost}
            onClick={() => setFilter(s)}
          >
            {s} ({byStatus[s] || 0})
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : filtered.length === 0 ? (
        <div className={`${panelClass} border-dashed`}>
          <p className="text-sm text-slate-500">No applications in this stage.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((a) => (
            <article key={a._id} className={panelClass}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{a.company}</h3>
                  <p className="text-sm text-slate-500">
                    {a.role}
                    {a.packageLpa != null ? ` · ${a.packageLpa} LPA` : ''}
                    {a.location ? ` · ${a.location}` : ''}
                  </p>
                </div>
                <span className="rounded-md bg-teal-50 px-2 py-1 text-xs font-medium capitalize text-teal-800 dark:bg-teal-950/40 dark:text-teal-200">
                  {a.status}
                </span>
              </div>
              {a.deadline ? (
                <p className="mt-2 text-xs text-slate-500">
                  Deadline {dayjs(a.deadline).format('MMM D, YYYY')}
                </p>
              ) : null}
              {a.notes ? (
                <p className="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                  {a.notes}
                </p>
              ) : null}
              {a.interviewNotes?.length ? (
                <p className="mt-2 text-xs text-slate-500">
                  {a.interviewNotes.length} interview note
                  {a.interviewNotes.length === 1 ? '' : 's'}
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={btnGhost} onClick={() => openEdit(a)}>
                  Edit
                </button>
                <button type="button" className={btnGhost} onClick={() => setNoteTarget(a)}>
                  Interview notes
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-red-300/60 px-3 py-2 text-sm text-red-700 dark:border-red-500/40 dark:text-red-300"
                  onClick={async () => {
                    if (!confirm('Delete application?')) return;
                    try {
                      await deleteApplication(a._id);
                      toast.success('Deleted');
                      await load();
                    } catch (err) {
                      toast.error(apiError(err, 'Delete failed'));
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-[var(--color-panel)] p-5 shadow-xl dark:bg-[var(--color-dark-panel)]">
            <h2 className="font-display text-xl font-semibold">
              {editing ? 'Edit application' : 'New application'}
            </h2>
            <form className="mt-4 space-y-3" onSubmit={form.handleSubmit(onSubmit)}>
              <input placeholder="Company" className={inputClass} {...form.register('company')} />
              <input placeholder="Role" className={inputClass} {...form.register('role')} />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="0.1"
                  placeholder="Package (LPA)"
                  className={inputClass}
                  {...form.register('packageLpa', { valueAsNumber: true })}
                />
                <input
                  placeholder="Location"
                  className={inputClass}
                  {...form.register('location')}
                />
              </div>
              <input
                type="date"
                className={inputClass}
                {...form.register('deadline')}
              />
              <select className={inputClass} {...form.register('status')}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                placeholder="Apply link"
                className={inputClass}
                {...form.register('applyLink')}
              />
              <input
                type="number"
                placeholder="ATS score"
                className={inputClass}
                {...form.register('atsScore', { valueAsNumber: true })}
              />
              <textarea
                placeholder="Eligibility"
                rows={2}
                className={inputClass}
                {...form.register('eligibility')}
              />
              <textarea
                placeholder="Notes"
                rows={2}
                className={inputClass}
                {...form.register('notes')}
              />
              <textarea
                placeholder="Resume notes"
                rows={2}
                className={inputClass}
                {...form.register('resumeNotes')}
              />
              <div className="flex justify-end gap-2">
                <button type="button" className={btnGhost} onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className={btnPrimary}>
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {noteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-[var(--color-panel)] p-5 shadow-xl dark:bg-[var(--color-dark-panel)]">
            <h2 className="font-display text-xl font-semibold">
              Interview notes — {noteTarget.company}
            </h2>
            {noteTarget.interviewNotes?.length ? (
              <ul className="mt-3 max-h-40 space-y-2 overflow-y-auto text-sm">
                {noteTarget.interviewNotes.map((n, i) => (
                  <li
                    key={n._id || i}
                    className="rounded-lg border border-[var(--color-line)] p-2 dark:border-[var(--color-dark-line)]"
                  >
                    {n.date ? dayjs(n.date).format('MMM D, YYYY') : 'No date'}
                    {n.questionsAsked ? ` · Q: ${n.questionsAsked}` : ''}
                    {n.learning ? ` · Learned: ${n.learning}` : ''}
                  </li>
                ))}
              </ul>
            ) : null}
            <form className="mt-4 space-y-3" onSubmit={noteForm.handleSubmit(onNote)}>
              <input type="date" className={inputClass} {...noteForm.register('date')} />
              <textarea
                placeholder="Questions asked"
                rows={2}
                className={inputClass}
                {...noteForm.register('questionsAsked')}
              />
              <textarea
                placeholder="Mistakes"
                rows={2}
                className={inputClass}
                {...noteForm.register('mistakes')}
              />
              <textarea
                placeholder="Learning"
                rows={2}
                className={inputClass}
                {...noteForm.register('learning')}
              />
              <textarea
                placeholder="Resources"
                rows={2}
                className={inputClass}
                {...noteForm.register('resources')}
              />
              <div className="flex justify-end gap-2">
                <button type="button" className={btnGhost} onClick={() => setNoteTarget(null)}>
                  Close
                </button>
                <button type="submit" className={btnPrimary}>
                  Add note
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
