import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import type {
  Assignment,
  Course,
  Exam,
} from '../types/models';
import { getCourse, deleteCourse } from '../services/courseService';
import {
  createAssignment,
  deleteAssignment,
  listAssignments,
  updateAssignment,
} from '../services/assignmentService';
import { createExam, deleteExam, listExams, updateExam } from '../services/examService';
import SmartAttendancePanel from '../components/SmartAttendancePanel';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';

type Tab = 'overview' | 'assignments' | 'attendance' | 'exams' | 'notes';

const assignmentSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  type: z.enum(['assignment', 'quiz', 'lab', 'project', 'exam', 'other']),
  dueDate: z.string().min(1),
  priority: z.enum(['low', 'medium', 'high']),
  status: z.enum(['todo', 'in_progress', 'submitted', 'graded', 'missed']),
  notes: z.string().optional(),
});

const examSchema = z.object({
  title: z.string().min(1).max(200),
  type: z.enum(['mid', 'end', 'quiz', 'viva', 'practical', 'surprise']),
  date: z.string().min(1),
  syllabus: z.string().optional(),
  notes: z.string().optional(),
  status: z.enum(['upcoming', 'completed', 'missed']),
});

type AssignmentValues = z.infer<typeof assignmentSchema>;
type ExamValues = z.infer<typeof examSchema>;

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>('overview');
  const [course, setCourse] = useState<Course | null>(null);
  const [counts, setCounts] = useState({ assignments: 0, exams: 0, notes: 0 });
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);

  const assignmentForm = useForm<AssignmentValues>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      title: '',
      description: '',
      type: 'assignment',
      dueDate: dayjs().format('YYYY-MM-DD'),
      priority: 'medium',
      status: 'todo',
      notes: '',
    },
  });

  const examForm = useForm<ExamValues>({
    resolver: zodResolver(examSchema),
    defaultValues: {
      title: '',
      type: 'mid',
      date: dayjs().format('YYYY-MM-DD'),
      syllabus: '',
      notes: '',
      status: 'upcoming',
    },
  });

  const loadCourse = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await getCourse(id);
      setCourse(res.data.course);
      setCounts(res.data.counts);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load course'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadAssignments = useCallback(async () => {
    if (!id) return;
    try {
      const res = await listAssignments({ courseId: id });
      setAssignments(res.data.assignments);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load assignments'));
    }
  }, [id]);

  const loadExams = useCallback(async () => {
    if (!id) return;
    try {
      const res = await listExams(id);
      setExams(res.data.exams);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load exams'));
    }
  }, [id]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  useEffect(() => {
    if (tab === 'assignments') void loadAssignments();
    if (tab === 'exams') void loadExams();
  }, [tab, loadAssignments, loadExams]);

  const onAssignmentSubmit = async (values: AssignmentValues) => {
    if (!id) return;
    try {
      if (editingAssignment) {
        await updateAssignment(editingAssignment._id, values);
        toast.success('Assignment updated');
      } else {
        await createAssignment({ ...values, course: id });
        toast.success('Assignment created');
      }
      setEditingAssignment(null);
      assignmentForm.reset({
        title: '',
        description: '',
        type: 'assignment',
        dueDate: dayjs().format('YYYY-MM-DD'),
        priority: 'medium',
        status: 'todo',
        notes: '',
      });
      await loadAssignments();
      await loadCourse();
    } catch (err) {
      toast.error(apiError(err, 'Save failed'));
    }
  };

  const onExamSubmit = async (values: ExamValues) => {
    if (!id) return;
    try {
      if (editingExam) {
        await updateExam(editingExam._id, values);
        toast.success('Exam updated');
      } else {
        await createExam({ ...values, course: id });
        toast.success('Exam created');
      }
      setEditingExam(null);
      examForm.reset({
        title: '',
        type: 'mid',
        date: dayjs().format('YYYY-MM-DD'),
        syllabus: '',
        notes: '',
        status: 'upcoming',
      });
      await loadExams();
      await loadCourse();
    } catch (err) {
      toast.error(apiError(err, 'Save failed'));
    }
  };

  const onDeleteCourse = async () => {
    if (!course || !confirm(`Delete course "${course.name}"?`)) return;
    try {
      await deleteCourse(course._id);
      toast.success('Course deleted');
      window.location.href = '/semesters';
    } catch (err) {
      toast.error(apiError(err, 'Delete failed'));
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!course) return <p className="text-sm text-slate-500">Course not found.</p>;

  const semesterId =
    typeof course.semester === 'string' ? course.semester : course.semester._id;
  const semesterName =
    typeof course.semester === 'object' ? course.semester.name : 'Semester';

  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'assignments', label: 'Assignments' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'exams', label: 'Exams' },
    { id: 'notes', label: 'Notes' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={`/semesters/${semesterId}`}
          className="text-sm text-teal-700 hover:underline dark:text-teal-300"
        >
          ← {semesterName}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="h-4 w-4 rounded-full"
              style={{ backgroundColor: course.colorTag }}
            />
            <div>
              <h1 className="font-display text-3xl font-semibold tracking-tight">{course.name}</h1>
              <p className="text-sm text-slate-500">
                {course.code}
                {course.faculty ? ` · ${course.faculty}` : ''}
                {course.classroom ? ` · ${course.classroom}` : ''} · {course.credits} credits
              </p>
            </div>
          </div>
          <button
            type="button"
            className="rounded-lg border border-red-300/60 px-3 py-2 text-sm text-red-700 dark:border-red-500/40 dark:text-red-300"
            onClick={() => void onDeleteCourse()}
          >
            Delete course
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-[var(--color-line)] dark:border-[var(--color-dark-line)]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={[
              'px-3 py-2 text-sm font-medium transition',
              tab === t.id
                ? 'border-b-2 border-teal-700 text-teal-800 dark:border-teal-400 dark:text-teal-200'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'Assignments', value: counts.assignments },
            { label: 'Exams', value: counts.exams },
            { label: 'Notes', value: counts.notes },
          ].map((item) => (
            <div key={item.label} className={panelClass}>
              <p className="text-xs uppercase tracking-[0.14em] text-slate-500">{item.label}</p>
              <p className="mt-2 font-display text-2xl font-semibold">{item.value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'assignments' ? (
        <div className="space-y-4">
          <form
            className={`${panelClass} space-y-3`}
            onSubmit={assignmentForm.handleSubmit(onAssignmentSubmit)}
          >
            <h3 className="font-semibold">
              {editingAssignment ? 'Edit assignment' : 'New assignment'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                placeholder="Title"
                className={inputClass}
                {...assignmentForm.register('title')}
              />
              <input
                type="date"
                className={inputClass}
                {...assignmentForm.register('dueDate')}
              />
              <select className={inputClass} {...assignmentForm.register('type')}>
                {['assignment', 'quiz', 'lab', 'project', 'exam', 'other'].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <select className={inputClass} {...assignmentForm.register('priority')}>
                {['low', 'medium', 'high'].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <select className={inputClass} {...assignmentForm.register('status')}>
                {['todo', 'in_progress', 'submitted', 'graded', 'missed'].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                placeholder="Notes"
                className={inputClass}
                {...assignmentForm.register('notes')}
              />
            </div>
            <textarea
              placeholder="Description"
              rows={2}
              className={inputClass}
              {...assignmentForm.register('description')}
            />
            <div className="flex gap-2">
              <button type="submit" className={btnPrimary}>
                {editingAssignment ? 'Update' : 'Create'}
              </button>
              {editingAssignment ? (
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => {
                    setEditingAssignment(null);
                    assignmentForm.reset();
                  }}
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <div className="space-y-2">
            {assignments.length === 0 ? (
              <p className="text-sm text-slate-500">No assignments yet.</p>
            ) : (
              assignments.map((a) => (
                <div key={a._id} className={`${panelClass} flex flex-wrap items-center justify-between gap-3 py-3`}>
                  <div>
                    <p className="font-medium">{a.title}</p>
                    <p className="text-xs text-slate-500">
                      Due {dayjs(a.dueDate).format('MMM D, YYYY')} · {a.priority} · {a.status}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => {
                        setEditingAssignment(a);
                        assignmentForm.reset({
                          title: a.title,
                          description: a.description || '',
                          type: a.type,
                          dueDate: dayjs(a.dueDate).format('YYYY-MM-DD'),
                          priority: a.priority,
                          status: a.status,
                          notes: a.notes || '',
                        });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="rounded-lg border border-red-300/60 px-3 py-2 text-sm text-red-700 dark:border-red-500/40 dark:text-red-300"
                      onClick={async () => {
                        if (!confirm('Delete assignment?')) return;
                        try {
                          await deleteAssignment(a._id);
                          toast.success('Deleted');
                          await loadAssignments();
                          await loadCourse();
                        } catch (err) {
                          toast.error(apiError(err, 'Delete failed'));
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === 'attendance' && id ? <SmartAttendancePanel courseId={id} /> : null}

      {tab === 'exams' ? (
        <div className="space-y-4">
          <form className={`${panelClass} space-y-3`} onSubmit={examForm.handleSubmit(onExamSubmit)}>
            <h3 className="font-semibold">{editingExam ? 'Edit exam' : 'New exam'}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input placeholder="Title" className={inputClass} {...examForm.register('title')} />
              <input type="date" className={inputClass} {...examForm.register('date')} />
              <select className={inputClass} {...examForm.register('type')}>
                {['mid', 'end', 'quiz', 'viva', 'practical', 'surprise'].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <select className={inputClass} {...examForm.register('status')}>
                {['upcoming', 'completed', 'missed'].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              placeholder="Syllabus"
              rows={2}
              className={inputClass}
              {...examForm.register('syllabus')}
            />
            <textarea
              placeholder="Notes"
              rows={2}
              className={inputClass}
              {...examForm.register('notes')}
            />
            <div className="flex gap-2">
              <button type="submit" className={btnPrimary}>
                {editingExam ? 'Update' : 'Create'}
              </button>
              {editingExam ? (
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => {
                    setEditingExam(null);
                    examForm.reset();
                  }}
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <div className="space-y-2">
            {exams.length === 0 ? (
              <p className="text-sm text-slate-500">No exams yet.</p>
            ) : (
              exams.map((e) => (
                <div
                  key={e._id}
                  className={`${panelClass} flex flex-wrap items-center justify-between gap-3 py-3`}
                >
                  <div>
                    <p className="font-medium">{e.title}</p>
                    <p className="text-xs text-slate-500">
                      {dayjs(e.date).format('MMM D, YYYY')} · {e.type} · {e.status}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => {
                        setEditingExam(e);
                        examForm.reset({
                          title: e.title,
                          type: e.type,
                          date: dayjs(e.date).format('YYYY-MM-DD'),
                          syllabus: e.syllabus || '',
                          notes: e.notes || '',
                          status: e.status,
                        });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="rounded-lg border border-red-300/60 px-3 py-2 text-sm text-red-700 dark:border-red-500/40 dark:text-red-300"
                      onClick={async () => {
                        if (!confirm('Delete exam?')) return;
                        try {
                          await deleteExam(e._id);
                          toast.success('Deleted');
                          await loadExams();
                          await loadCourse();
                        } catch (err) {
                          toast.error(apiError(err, 'Delete failed'));
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === 'notes' ? (
        <div className={`${panelClass} border-dashed`}>
          <h3 className="font-semibold">Notes</h3>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Course notes editor arrives in a later phase. Placeholder for now.
          </p>
        </div>
      ) : null}
    </div>
  );
}
