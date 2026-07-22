import { Link, Outlet } from 'react-router-dom';
import ThemeToggle from '../components/ThemeToggle';

export default function AuthLayout() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--color-surface)] dark:bg-[var(--color-dark-surface)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(15,118,110,0.18),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(15,23,42,0.08),_transparent_45%)] dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(45,212,191,0.12),_transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(15,23,42,0.65),_transparent_45%)]" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6 sm:px-6">
        <header className="mb-8 flex items-center justify-between">
          <Link to="/" className="font-display text-2xl font-semibold tracking-tight text-teal-800 dark:text-teal-300">
            Academic Tracker
          </Link>
          <ThemeToggle />
        </header>

        <main className="flex flex-1 items-center justify-center pb-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
