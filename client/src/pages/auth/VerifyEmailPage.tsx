import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { verifyEmail } from '../../services/authService';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email…');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token is missing.');
      return;
    }

    (async () => {
      try {
        const res = await verifyEmail(token);
        setStatus('success');
        setMessage(res.message || 'Email verified successfully.');
      } catch (err: unknown) {
        setStatus('error');
        setMessage(
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
            'Verification failed.'
        );
      }
    })();
  }, [token]);

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] p-6 text-center shadow-sm dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)] sm:p-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Email verification</h1>
      <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">{message}</p>
      {status !== 'loading' ? (
        <Link
          to="/login"
          className="mt-6 inline-flex rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white dark:bg-teal-500 dark:text-slate-950"
        >
          Continue to login
        </Link>
      ) : null}
    </div>
  );
}
