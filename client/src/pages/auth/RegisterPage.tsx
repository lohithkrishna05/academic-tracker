import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useState } from 'react';
import { BRANCHES, BRANCH_VALUES, ROLL_PATTERN, YEARS, yearLabel } from '../../constants/academics';

const schema = z
  .object({
    name: z.string().min(2, 'Name is required').max(80),
    email: z.string().email('Enter a valid email'),
    year: z.coerce.number<string>().int().min(1, 'Select your year').max(5),
    branch: z.enum(BRANCH_VALUES, { message: 'Select your branch' }),
    rollNumber: z
      .string()
      .trim()
      .min(1, 'Roll number is required')
      .max(30)
      .regex(ROLL_PATTERN, 'Only letters, numbers, / and -'),
    password: z.string().min(8, 'At least 8 characters'),
    confirmPassword: z.string().min(8, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;

const fieldClass =
  'w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { year: '', branch: '' as FormInput['branch'], rollNumber: '' },
  });

  const onSubmit = async (values: FormValues) => {
    setServerError('');
    try {
      const { retryAfter } = await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
        year: values.year,
        branch: values.branch,
        rollNumber: values.rollNumber.toUpperCase(),
      });
      navigate('/verify-email', {
        replace: true,
        state: { email: values.email, resendAt: Date.now() + retryAfter * 1000 },
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Registration failed';
      setServerError(message);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] p-6 shadow-sm dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)] sm:p-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Create account</h1>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        Start tracking semesters, deadlines, and placement prep.
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="name">
            Full name
          </label>
          <input
            id="name"
            className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
            {...register('name')}
          />
          {errors.name ? <p className="mt-1 text-sm text-red-600">{errors.name.message}</p> : null}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
            {...register('email')}
          />
          {errors.email ? <p className="mt-1 text-sm text-red-600">{errors.email.message}</p> : null}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium" htmlFor="year">
              Year
            </label>
            <select id="year" className={fieldClass} {...register('year')}>
              <option value="">Select</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {yearLabel(y)}
                </option>
              ))}
            </select>
            {errors.year ? <p className="mt-1 text-sm text-red-600">{errors.year.message}</p> : null}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium" htmlFor="rollNumber">
              Roll number
            </label>
            <input
              id="rollNumber"
              autoComplete="off"
              className={`${fieldClass} uppercase`}
              {...register('rollNumber')}
            />
            {errors.rollNumber ? (
              <p className="mt-1 text-sm text-red-600">{errors.rollNumber.message}</p>
            ) : null}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="branch">
            Branch
          </label>
          <select id="branch" className={fieldClass} {...register('branch')}>
            <option value="">Select your branch</option>
            {BRANCHES.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
          {errors.branch ? <p className="mt-1 text-sm text-red-600">{errors.branch.message}</p> : null}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
            {...register('password')}
          />
          {errors.password ? <p className="mt-1 text-sm text-red-600">{errors.password.message}</p> : null}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="confirmPassword">
            Confirm password
          </label>
          <input
            id="confirmPassword"
            type="password"
            className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
            {...register('confirmPassword')}
          />
          {errors.confirmPassword ? (
            <p className="mt-1 text-sm text-red-600">{errors.confirmPassword.message}</p>
          ) : null}
        </div>

        {serverError ? <p className="text-sm text-red-600">{serverError}</p> : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          {isSubmitting ? 'Creating…' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-teal-700 hover:underline dark:text-teal-300">
          Sign in
        </Link>
      </p>
    </div>
  );
}
