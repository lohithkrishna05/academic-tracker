import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import type { Course, Semester, SemesterStats } from '../types/models';
import { getSemester } from '../services/semesterService';
import { createCourse } from '../services/courseService';
import { apiError, btnGhost, btnPrimary, inputClass, panelClass } from '../utils/ui';

const courseSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().min(1).max(40),
  faculty: z.string().max(120).optional(),
  credits: z.number().min(0).max(20).optional(),
  classroom: z.string().max(80).optional(),
  colorTag: z.string().optional(),
});

type CourseValues = z.infer<typeof courseSchema>;

export default function SemesterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [semester, setSemester] = useState<Semester | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [stats, setStats] = useState<SemesterStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const form = useForm<CourseValues>({
    resolver: zodResolver(courseSchema),
    defaultValues: {
      name: '',
      code: '',
      faculty: '',
      credits: 3,
      classroom: '',
      colorTag: '#0f766e',
    },
  });

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await getSemester(id);
      setSemester(res.data.semester);
      setCourses(res.data.courses);
      setStats(res.data.stats);
    } catch (err) {
      toast.error(apiError(err, 'Failed to load semester'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id]);

  const onAddCourse = async (values: CourseValues) => {
    if (!id) return;
    try {
      await createCourse({
        semester: id,
        name: values.name,
        code: values.code,
        faculty: values.faculty || undefined,
        credits: values.credits,
        classroom: values.classroom || undefined,
        colorTag: values.colorTag || '#0f766e',
      });
      toast.success('Course added');
      form.reset({
        name: '',
        code: '',
        faculty: '',
        credits: 3,
        classroom: '',
        colorTag: '#0f766e',
      });
      setShowForm(false);
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not add course'));
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading…</p>;
  }

  if (!semester) {
    return <p className="text-sm text-slate-500">Semester not found.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/semesters"
          className="text-sm text-teal-700 hover:underline dark:text-teal-300"
        >
          ← Semesters
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">{semester.name}</h1>
        {semester.notes ? (
          <p className="mt-1 text-slate-500 dark:text-slate-400">{semester.notes}</p>
        ) : null}
      </div>

      {stats ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: 'Courses', value: String(stats.courseCount) },
            { label: 'Assignments done', value: `${stats.assignmentCompletion}%` },
            { label: 'Attendance', value: `${stats.attendancePercent}%` },
          ].map((item) => (
            <div key={item.label} className={panelClass}>
              <p className="text-xs uppercase tracking-[0.14em] text-slate-500">{item.label}</p>
              <p className="mt-2 font-display text-2xl font-semibold text-teal-800 dark:text-teal-300">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Courses</h2>
        <div className="flex flex-wrap gap-2">
          <Link to={`/semesters/${id}/timetable`} className={btnGhost}>
            Timetable
          </Link>
          <button type="button" className={btnPrimary} onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Close' : 'Add course'}
          </button>
        </div>
      </div>

      {showForm ? (
        <form className={`${panelClass} space-y-3`} onSubmit={form.handleSubmit(onAddCourse)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Course name"
              className={inputClass}
              {...form.register('name')}
            />
            <input placeholder="Code" className={inputClass} {...form.register('code')} />
            <input
              placeholder="Faculty"
              className={inputClass}
              {...form.register('faculty')}
            />
            <input
              placeholder="Classroom"
              className={inputClass}
              {...form.register('classroom')}
            />
            <input
              type="number"
              placeholder="Credits"
              className={inputClass}
              {...form.register('credits', { valueAsNumber: true })}
            />
            <input type="color" className="h-10 w-full" {...form.register('colorTag')} />
          </div>
          <button type="submit" className={btnPrimary}>
            Create course
          </button>
        </form>
      ) : null}

      {courses.length === 0 ? (
        <div className={`${panelClass} border-dashed`}>
          <p className="text-sm text-slate-500">No courses in this semester yet.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <Link
              key={c._id}
              to={`/courses/${c._id}`}
              className={`${panelClass} transition hover:border-teal-600 dark:hover:border-teal-400`}
            >
              <div className="flex items-center gap-3">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: c.colorTag || '#0f766e' }}
                />
                <div>
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-xs text-slate-500">
                    {c.code} · {c.credits} credits
                  </p>
                </div>
              </div>
              {c.faculty ? (
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{c.faculty}</p>
              ) : null}
            </Link>
          ))}
        </div>
      )}

      {!showForm ? (
        <button type="button" className={btnGhost} onClick={() => setShowForm(true)}>
          + Add another course
        </button>
      ) : null}
    </div>
  );
}
