import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { resendVerification, verifyEmail } from '../../services/authService';
import { apiError } from '../../utils/ui';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  otp: z.string().regex(/^[0-9]{6}$/, 'Enter the 6-digit code'),
});

type FormValues = z.infer<typeof schema>;

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  // Router state survives a page reload, so the countdown does too
  const state = useLocation().state as { email?: string; resendAt?: number } | null;
  const [resendAt, setResendAt] = useState(state?.resendAt ?? 0);
  const [now, setNow] = useState(() => Date.now());
  const [resending, setResending] = useState(false);
  const [serverError, setServerError] = useState('');
  const [notice, setNotice] = useState('');
  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    resetField,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: state?.email ?? '', otp: '' },
  });

  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (resendAt <= Date.now()) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= resendAt) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  const startCooldown = (seconds: number) => {
    const until = Date.now() + seconds * 1000;
    setNow(Date.now());
    setResendAt(until);
    navigate('.', { replace: true, state: { email: getValues('email'), resendAt: until } });
  };

  const onSubmit = async (values: FormValues) => {
    setServerError('');
    setNotice('');
    try {
      const res = await verifyEmail(values);
      toast.success(res.message || 'Email verified successfully');
      navigate('/login', { replace: true });
    } catch (err: unknown) {
      setServerError(apiError(err, 'Verification failed'));
    }
  };

  const onResend = async () => {
    if (!(await trigger('email'))) return;
    setServerError('');
    setNotice('');
    setResending(true);
    try {
      const res = await resendVerification(getValues('email'));
      setNotice(res.message || 'A new code has been sent.');
      resetField('otp');
      setFocus('otp');
      startCooldown(res.data.retryAfter);
    } catch (err: unknown) {
      setServerError(apiError(err, 'Could not resend the code'));
      const retryAfter = (err as { response?: { data?: { retryAfter?: number } } })?.response?.data
        ?.retryAfter;
      if (retryAfter) startCooldown(retryAfter);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] p-6 shadow-sm dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)] sm:p-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Verify your email</h1>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
        Enter the 6-digit code we emailed you. Codes expire after 5 minutes. Use Resend OTP if you
        need a new one.
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
            {...register('email')}
          />
          {errors.email ? <p className="mt-1 text-sm text-red-600">{errors.email.message}</p> : null}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="otp">
            Verification code
          </label>
          <input
            id="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 text-center text-2xl font-semibold tracking-[0.4em] outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
            {...register('otp')}
          />
          {errors.otp ? <p className="mt-1 text-sm text-red-600">{errors.otp.message}</p> : null}
        </div>

        {serverError ? (
          <p role="alert" className="text-sm text-red-600">
            {serverError}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="text-sm text-teal-700 dark:text-teal-300">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          {isSubmitting ? 'Verifying…' : 'Verify'}
        </button>
        <button
          type="button"
          onClick={onResend}
          disabled={resending || secondsLeft > 0}
          className="w-full rounded-lg border border-[var(--color-line)] px-4 py-2.5 text-sm font-medium transition hover:border-teal-600 disabled:opacity-60 dark:border-[var(--color-dark-line)] dark:hover:border-teal-400"
        >
          {resending ? 'Sending…' : secondsLeft > 0 ? `Resend OTP in ${secondsLeft}s` : 'Resend OTP'}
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
