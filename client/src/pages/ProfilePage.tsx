import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { changePassword, resendVerification, updateProfile } from '../services/authService';

const profileSchema = z.object({
  name: z.string().min(2).max(80),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Required'),
    newPassword: z.string().min(8, 'At least 8 characters'),
    confirmPassword: z.string().min(8),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: { name: user?.name || '' },
  });

  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
  });

  const onProfile = async (values: ProfileValues) => {
    try {
      const res = await updateProfile({ name: values.name });
      setUser(res.data.user);
      toast.success('Profile updated');
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Update failed'
      );
    }
  };

  const onPassword = async (values: PasswordValues) => {
    try {
      await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success('Password changed. Please log in again.');
      await logout();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not change password'
      );
    }
  };

  const onResend = async () => {
    try {
      await resendVerification(user!.email);
      toast.success('Verification code sent');
      navigate('/verify-email', { state: { email: user!.email } });
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not resend'
      );
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-slate-500 dark:text-slate-400">{user?.email}</p>
      </div>

      <section className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] p-5 dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)]">
        <h2 className="font-semibold">Account</h2>
        <form className="mt-4 space-y-4" onSubmit={profileForm.handleSubmit(onProfile)}>
          <div>
            <label className="mb-1.5 block text-sm font-medium" htmlFor="name">
              Name
            </label>
            <input
              id="name"
              className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
              {...profileForm.register('name')}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white dark:bg-teal-500 dark:text-slate-950"
            >
              Save profile
            </button>
            {!user?.isEmailVerified ? (
              <button
                type="button"
                onClick={onResend}
                className="rounded-lg border border-[var(--color-line)] px-4 py-2 text-sm font-medium dark:border-[var(--color-dark-line)]"
              >
                Resend verification
              </button>
            ) : (
              <span className="text-sm text-teal-700 dark:text-teal-300">Email verified</span>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-panel)] p-5 dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)]">
        <h2 className="font-semibold">Change password</h2>
        <form className="mt-4 space-y-4" onSubmit={passwordForm.handleSubmit(onPassword)}>
          <input
            type="password"
            placeholder="Current password"
            className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
            {...passwordForm.register('currentPassword')}
          />
          <input
            type="password"
            placeholder="New password"
            className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
            {...passwordForm.register('newPassword')}
          />
          <input
            type="password"
            placeholder="Confirm new password"
            className="w-full rounded-lg border border-[var(--color-line)] bg-transparent px-3 py-2.5 outline-none ring-teal-600/30 focus:ring-2 dark:border-[var(--color-dark-line)]"
            {...passwordForm.register('confirmPassword')}
          />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
          >
            Update password
          </button>
        </form>
      </section>
    </div>
  );
}
