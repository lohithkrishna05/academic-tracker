import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { forgotPassword } from '../../services/authService';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
});

type FormValues = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    try {
      await forgotPassword(values.email);
      setSent(true);
      toast.success('Check your email for a reset link');
    } catch {
      toast.error('Could not send reset email');
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] p-6 shadow-sm dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)] sm:p-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Forgot password</h1>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        Enter your email and we&apos;ll send a reset link. Without SMTP, the link is logged in the server console.
      </p>

      {sent ? (
        <div className="mt-6 rounded-lg bg-teal-50 p-4 text-sm text-teal-900 dark:bg-teal-950/40 dark:text-teal-200">
          If that email exists, a reset link has been sent.
        </div>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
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
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-medium text-teal-700 hover:underline dark:text-teal-300">
          Back to login
        </Link>
      </p>
    </div>
  );
}
