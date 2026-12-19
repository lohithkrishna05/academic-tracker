import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { HiOutlinePencilSquare, HiOutlineTrash } from 'react-icons/hi2';
import type { CoreSubject, TopicStatus } from '../types/models';
import {
  addTopic,
  applySuggestions,
  createSubject,
  deleteSubject,
  deleteTopic,
  listSubjects,
  updateSubject,
  updateTopic,
} from '../services/coreSubjectService';
import { BRANCHES } from '../constants/academics';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';

const subjectSchema = z.object({
  name: z.string().trim().min(1, 'Enter a subject name').max(120),
});

const topicSchema = z.object({
  title: z.string().trim().min(1, 'Enter a topic').max(200),
});

type SubjectValues = z.infer<typeof subjectSchema>;
type TopicValues = z.infer<typeof topicSchema>;

function branchName(code: string | null) {
  return BRANCHES.find((b) => b.value === code)?.label ?? code ?? '';
}

export default function CoreSubjectsPage() {
  const [subjects, setSubjects] = useState<CoreSubject[]>([]);
  const [overall, setOverall] = useState(0);
  const [branch, setBranch] = useState<string | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const subjectForm = useForm<SubjectValues>({
    resolver: zodResolver(subjectSchema),
    defaultValues: { name: '' },
  });

  const topicForm = useForm<TopicValues>({
    resolver: zodResolver(topicSchema),
    defaultValues: { title: '' },
  });

  const load = useCallback(async () => {
    try {
      const res = await listSubjects();
      const list = res.data.subjects ?? [];
      setSubjects(list);
      setOverall(res.data.overallPlacementPrep ?? 0);
      setBranch(res.data.branch ?? null);
      setMissing(res.data.missingSuggestions ?? []);
      // Keep the open subject if it still exists (it may have just been deleted)
      setExpanded((current) =>
        current && list.some((s) => s._id === current) ? current : (list[0]?._id ?? null)
      );
    } catch (err) {
      toast.error(apiError(err, 'Failed to load subjects'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<unknown>, success: string | null, fallback: string) => {
    setBusy(true);
    try {
      await action();
      if (success) toast.success(success);
      await load();
    } catch (err) {
      toast.error(apiError(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const onAddSubject = (values: SubjectValues) =>
    run(
      async () => {
        await createSubject({ name: values.name });
        subjectForm.reset({ name: '' });
      },
      'Subject added',
      'Could not add subject'
    );

  const onAddTopic = (subjectId: string, values: TopicValues) =>
    run(
      async () => {
        await addTopic(subjectId, { title: values.title });
        topicForm.reset({ title: '' });
      },
      'Topic added',
      'Could not add topic'
    );

  const onApplySuggestions = () =>
    run(
      async () => {
        const res = await applySuggestions();
        toast.success(res.message || 'Suggestions added');
      },
      null,
      'Could not add suggestions'
    );

  const onRename = (id: string, name: string) => {
    const trimmed = name.trim();
    setRenaming(null);
    if (!trimmed) return;
    void run(() => updateSubject(id, { name: trimmed }), 'Subject renamed', 'Rename failed');
  };

  const onDeleteSubject = (s: CoreSubject) => {
    if (!confirm(`Delete "${s.name}" and its ${s.topics.length} topic(s)?`)) return;
    void run(() => deleteSubject(s._id), 'Subject deleted', 'Delete failed');
  };

  const patchTopic = (
    subjectId: string,
    topicId: string,
    payload: { status?: TopicStatus; confidence?: number; incrementRevision?: boolean }
  ) => run(() => updateTopic(subjectId, topicId, payload), null, 'Update failed');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Branch Prep</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          {branch
            ? `Placement and exam prep for ${branchName(branch)}. Add, rename or remove subjects to fit your plan.`
            : 'Track the subjects you are preparing for placements and exams.'}
        </p>
      </div>

      {!loading && !branch ? (
        <div className={`${panelClass} border-amber-300 dark:border-amber-500/40`}>
          <p className="text-sm">
            Set your branch in your profile to get suggested subjects for it. You can still add
            your own below.
          </p>
          <Link to="/profile" className={`${btnPrimary} mt-3 inline-flex`}>
            Go to profile
          </Link>
        </div>
      ) : null}

      {branch && missing.length ? (
        <div className={panelClass}>
          <p className="text-sm">
            Suggested for {branch} that you don&apos;t have: {missing.join(', ')}.
          </p>
          <button
            type="button"
            className={`${btnGhost} mt-3`}
            disabled={busy}
            onClick={() => void onApplySuggestions()}
          >
            Add {missing.length === 1 ? 'it' : `these ${missing.length}`}
          </button>
        </div>
      ) : null}

      <div className={panelClass}>
        <p className="text-xs uppercase tracking-[0.14em] text-slate-500">Overall prep</p>
        <p className="mt-2 font-display text-3xl font-semibold text-teal-800 dark:text-teal-300">
          {overall}%
        </p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-teal-700 dark:bg-teal-400"
            style={{ width: `${overall}%` }}
          />
        </div>
      </div>

      <form className="flex flex-wrap gap-2" onSubmit={subjectForm.handleSubmit(onAddSubject)}>
        <input
          placeholder="New subject name"
          className={`${inputClass} max-w-xs`}
          {...subjectForm.register('name')}
        />
        <button type="submit" className={btnPrimary} disabled={busy}>
          Add subject
        </button>
        {subjectForm.formState.errors.name ? (
          <p className="w-full text-sm text-red-600">{subjectForm.formState.errors.name.message}</p>
        ) : null}
      </form>

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : !subjects.length ? (
        <div className={`${panelClass} border-dashed`}>
          <p className="text-sm text-slate-500">No prep subjects yet. Add one above.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {subjects.map((s) => {
            const open = expanded === s._id;
            const pct = s.progressPercent ?? 0;
            const topics = s.topics ?? [];
            return (
              <div key={s._id} className={panelClass}>
                <div className="flex items-center justify-between gap-3">
                  {renaming?.id === s._id ? (
                    <form
                      className="flex flex-1 gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        onRename(s._id, renaming.name);
                      }}
                    >
                      <input
                        autoFocus
                        className={inputClass}
                        value={renaming.name}
                        maxLength={120}
                        onChange={(e) => setRenaming({ id: s._id, name: e.target.value })}
                        onKeyDown={(e) => e.key === 'Escape' && setRenaming(null)}
                      />
                      <button type="submit" className={btnPrimary}>
                        Save
                      </button>
                      <button type="button" className={btnGhost} onClick={() => setRenaming(null)}>
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                      onClick={() => setExpanded(open ? null : s._id)}
                    >
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold">{s.name}</h3>
                        <p className="text-xs text-slate-500">
                          {topics.length} topics · {pct}% complete
                        </p>
                      </div>
                      <div className="flex min-w-24 items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-teal-700 dark:bg-teal-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium">{pct}%</span>
                      </div>
                    </button>
                  )}
                  {renaming?.id !== s._id ? (
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        title="Rename"
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        onClick={() => setRenaming({ id: s._id, name: s.name })}
                      >
                        <HiOutlinePencilSquare className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Delete subject"
                        className="rounded p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        disabled={busy}
                        onClick={() => onDeleteSubject(s)}
                      >
                        <HiOutlineTrash className="h-4 w-4" />
                      </button>
                    </div>
                  ) : null}
                </div>

                {open ? (
                  <div className="mt-4 space-y-3 border-t border-[var(--color-line)] pt-4 dark:border-[var(--color-dark-line)]">
                    {topics.map((t) => (
                      <div
                        key={t._id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-line)] p-3 dark:border-[var(--color-dark-line)]"
                      >
                        <div>
                          <p className="font-medium">{t.title}</p>
                          <p className="text-xs text-slate-500">
                            Revisions: {t.revisionCount ?? 0} · Confidence: {t.confidence ?? 1}/5
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            className={`${inputClass} w-auto py-1.5`}
                            value={t.status}
                            onChange={(e) =>
                              void patchTopic(s._id, t._id, {
                                status: e.target.value as TopicStatus,
                              })
                            }
                          >
                            <option value="not_started">Not started</option>
                            <option value="in_progress">In progress</option>
                            <option value="completed">Completed</option>
                          </select>
                          <select
                            className={`${inputClass} w-auto py-1.5`}
                            value={t.confidence ?? 1}
                            onChange={(e) =>
                              void patchTopic(s._id, t._id, {
                                confidence: Number(e.target.value),
                              })
                            }
                          >
                            {[1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                Conf {n}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className={btnGhost}
                            onClick={() =>
                              void patchTopic(s._id, t._id, { incrementRevision: true })
                            }
                          >
                            + Revision
                          </button>
                          <button
                            type="button"
                            title="Delete topic"
                            className="rounded p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            disabled={busy}
                            onClick={() =>
                              void run(() => deleteTopic(s._id, t._id), 'Topic deleted', 'Delete failed')
                            }
                          >
                            <HiOutlineTrash className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {!topics.length ? (
                      <p className="text-sm text-slate-500">No topics yet.</p>
                    ) : null}

                    <form
                      className="flex flex-wrap gap-2"
                      onSubmit={topicForm.handleSubmit((v) => onAddTopic(s._id, v))}
                    >
                      <input
                        placeholder="New topic"
                        className={`${inputClass} max-w-xs`}
                        {...topicForm.register('title')}
                      />
                      <button type="submit" className={btnPrimary} disabled={busy}>
                        Add topic
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
