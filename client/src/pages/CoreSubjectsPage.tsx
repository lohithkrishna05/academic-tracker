import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import type { CoreSubject, TopicStatus } from '../types/models';
import {
  addTopic,
  createSubject,
  listSubjects,
  updateTopic,
} from '../services/coreSubjectService';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';

const subjectSchema = z.object({
  name: z.string().min(1).max(120),
});

const topicSchema = z.object({
  title: z.string().min(1).max(200),
});

type SubjectValues = z.infer<typeof subjectSchema>;
type TopicValues = z.infer<typeof topicSchema>;

export default function CoreSubjectsPage() {
  const [subjects, setSubjects] = useState<CoreSubject[]>([]);
  const [overall, setOverall] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const subjectForm = useForm<SubjectValues>({
    resolver: zodResolver(subjectSchema),
    defaultValues: { name: '' },
  });

  const topicForm = useForm<TopicValues>({
    resolver: zodResolver(topicSchema),
    defaultValues: { title: '' },
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await listSubjects();
      setSubjects(res.data.subjects);
      setOverall(res.data.overallPlacementPrep);
      if (!expanded && res.data.subjects[0]) {
        setExpanded(res.data.subjects[0]._id);
      }
    } catch (err) {
      toast.error(apiError(err, 'Failed to load subjects'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onAddSubject = async (values: SubjectValues) => {
    try {
      await createSubject({ name: values.name });
      toast.success('Subject added');
      subjectForm.reset({ name: '' });
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not add subject'));
    }
  };

  const onAddTopic = async (subjectId: string, values: TopicValues) => {
    try {
      await addTopic(subjectId, { title: values.title });
      toast.success('Topic added');
      topicForm.reset({ title: '' });
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not add topic'));
    }
  };

  const patchTopic = async (
    subjectId: string,
    topicId: string,
    payload: {
      status?: TopicStatus;
      confidence?: number;
      incrementRevision?: boolean;
    }
  ) => {
    try {
      await updateTopic(subjectId, topicId, payload);
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Update failed'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Core Prep</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Track CS fundamentals and revision progress.
        </p>
      </div>

      <div className={panelClass}>
        <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
          Overall placement prep
        </p>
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

      <form
        className="flex flex-wrap gap-2"
        onSubmit={subjectForm.handleSubmit(onAddSubject)}
      >
        <input
          placeholder="New subject name"
          className={`${inputClass} max-w-xs`}
          {...subjectForm.register('name')}
        />
        <button type="submit" className={btnPrimary}>
          Add subject
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <div className="space-y-3">
          {subjects.map((s) => {
            const open = expanded === s._id;
            const pct = s.progressPercent ?? 0;
            return (
              <div key={s._id} className={panelClass}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 text-left"
                  onClick={() => setExpanded(open ? null : s._id)}
                >
                  <div>
                    <h3 className="font-semibold">{s.name}</h3>
                    <p className="text-xs text-slate-500">
                      {s.topics.length} topics · {pct}% complete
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

                {open ? (
                  <div className="mt-4 space-y-3 border-t border-[var(--color-line)] pt-4 dark:border-[var(--color-dark-line)]">
                    {s.topics.map((t) => (
                      <div
                        key={t._id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-line)] p-3 dark:border-[var(--color-dark-line)]"
                      >
                        <div>
                          <p className="font-medium">{t.title}</p>
                          <p className="text-xs text-slate-500">
                            Revisions: {t.revisionCount} · Confidence: {t.confidence}/5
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
                            value={t.confidence}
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
                        </div>
                      </div>
                    ))}

                    <form
                      className="flex flex-wrap gap-2"
                      onSubmit={topicForm.handleSubmit((v) => onAddTopic(s._id, v))}
                    >
                      <input
                        placeholder="New topic"
                        className={`${inputClass} max-w-xs`}
                        {...topicForm.register('title')}
                      />
                      <button type="submit" className={btnPrimary}>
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
