import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import { HiOutlineArchiveBox, HiOutlinePencilSquare, HiOutlineTrash } from 'react-icons/hi2';
import type { Semester } from '../types/models';
import {
  archiveSemester,
  createSemester,
  deleteSemester,
  listSemesters,
  unarchiveSemester,
  updateSemester,
} from '../services/semesterService';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';
import TimetableAssistant from '../components/TimetableAssistant';

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

type FormValues = z.infer<typeof schema>;

export default function SemestersPage() {
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Semester | null>(null);
  const [assistantKey, setAssistantKey] = useState(0);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', startDate: '', endDate: '', notes: '' },
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await listSemesters(includeArchived);
      setSemesters(res.data.semesters);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load semesters'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [includeArchived]);

  const openCreate = () => {
    setEditing(null);
    form.reset({ name: '', startDate: '', endDate: '', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (s: Semester) => {
    setEditing(s);
    form.reset({
      name: s.name,
      startDate: s.startDate ? dayjs(s.startDate).format('YYYY-MM-DD') : '',
      endDate: s.endDate ? dayjs(s.endDate).format('YYYY-MM-DD') : '',
      notes: s.notes || '',
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: FormValues) => {
    try {
      const payload = {
        name: values.name,
        startDate: values.startDate || undefined,
        endDate: values.endDate || undefined,
        notes: values.notes || undefined,
      };
      if (editing) {
        await updateSemester(editing._id, payload);
        toast.success('Semester updated');
      } else {
        await createSemester(payload);
        toast.success('Semester created');
      }
      setModalOpen(false);
      setAssistantKey((k) => k + 1);
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Save failed'));
    }
  };

  const onArchive = async (s: Semester) => {
    try {
      if (s.isArchived) {
        await unarchiveSemester(s._id);
        toast.success('Semester restored');
      } else {
        await archiveSemester(s._id);
        toast.success('Semester archived');
      }
      setAssistantKey((k) => k + 1);
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Archive failed'));
    }
  };

  const onDelete = async (s: Semester) => {
    if (!confirm(`Delete "${s.name}" and all related courses?`)) return;
    try {
      await deleteSemester(s._id);
      toast.success('Semester deleted');
      setAssistantKey((k) => k + 1);
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Delete failed'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Semesters</h1>
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            Organize courses by academic term.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            Show archived
          </label>
          <button type="button" className={btnPrimary} onClick={openCreate}>
            New semester
          </button>
        </div>
      </div>

      <TimetableAssistant
        key={assistantKey}
        onImported={() => void load()}
        onSemesterCreated={() => void load()}
      />

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : semesters.length === 0 ? (
        <div className={`${panelClass} border-dashed`}>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No semesters yet. Create one to start tracking courses.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {semesters.map((s) => (
            <article key={s._id} className={panelClass}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    to={`/semesters/${s._id}`}
                    className="font-display text-xl font-semibold text-teal-800 hover:underline dark:text-teal-300"
                  >
                    {s.name}
                  </Link>
                  {s.isArchived ? (
                    <span className="ml-2 text-[10px] uppercase tracking-wide text-amber-700 dark:text-amber-300">
                      Archived
                    </span>
                  ) : null}
                  <p className="mt-1 text-xs text-slate-500">
                    {s.startDate || s.endDate
                      ? `${s.startDate ? dayjs(s.startDate).format('MMM D, YYYY') : '—'} → ${
                          s.endDate ? dayjs(s.endDate).format('MMM D, YYYY') : '—'
                        }`
                      : 'No dates set'}
                  </p>
                </div>
              </div>
              {s.notes ? (
                <p className="mt-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
                  {s.notes}
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={btnGhost} onClick={() => openEdit(s)}>
                  <HiOutlinePencilSquare className="mr-1 inline h-4 w-4" />
                  Edit
                </button>
                <button type="button" className={btnGhost} onClick={() => void onArchive(s)}>
                  <HiOutlineArchiveBox className="mr-1 inline h-4 w-4" />
                  {s.isArchived ? 'Restore' : 'Archive'}
                </button>
                <button
                  type="button"
                  className="rounded-lg border border-red-300/60 px-3 py-2 text-sm font-medium text-red-700 dark:border-red-500/40 dark:text-red-300"
                  onClick={() => void onDelete(s)}
                >
                  <HiOutlineTrash className="mr-1 inline h-4 w-4" />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--color-panel)] p-5 shadow-xl dark:bg-[var(--color-dark-panel)]">
            <h2 className="font-display text-xl font-semibold">
              {editing ? 'Edit semester' : 'New semester'}
            </h2>
            <form className="mt-4 space-y-3" onSubmit={form.handleSubmit(onSubmit)}>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="sem-name">
                  Name
                </label>
                <input id="sem-name" className={inputClass} {...form.register('name')} />
                {form.formState.errors.name ? (
                  <p className="mt-1 text-xs text-red-600">{form.formState.errors.name.message}</p>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium" htmlFor="sem-start">
                    Start
                  </label>
                  <input
                    id="sem-start"
                    type="date"
                    className={inputClass}
                    {...form.register('startDate')}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium" htmlFor="sem-end">
                    End
                  </label>
                  <input
                    id="sem-end"
                    type="date"
                    className={inputClass}
                    {...form.register('endDate')}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="sem-notes">
                  Notes
                </label>
                <textarea
                  id="sem-notes"
                  rows={3}
                  className={inputClass}
                  {...form.register('notes')}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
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
    </div>
  );
}
