import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { resetPassword } from '../../services/authService';

const schema = z
  .object({
    password: z.string().min(8, 'At least 8 characters'),
    confirmPassword: z.string().min(8),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormValues = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    if (!token) {
      setServerError('Reset token is missing');
      return;
    }
    try {
      await resetPassword({ token, password: values.password });
      toast.success('Password updated');
      navigate('/login', { replace: true });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Reset failed';
      setServerError(message);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] p-6 shadow-sm dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)] sm:p-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Reset password</h1>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Choose a new password for your account.</p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="password">
            New password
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
          disabled={isSubmitting || !token}
          className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          {isSubmitting ? 'Saving…' : 'Update password'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-medium text-teal-700 hover:underline dark:text-teal-300">
          Back to login
        </Link>
      </p>
    </div>
  );
}
