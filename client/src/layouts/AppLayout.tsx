import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  HiOutlineAcademicCap,
  HiOutlineArrowRightOnRectangle,
  HiOutlineBriefcase,
  HiOutlineCalendarDays,
  HiOutlineChartBar,
  HiOutlineCheckBadge,
  HiOutlineClipboardDocumentList,
  HiOutlineCog6Tooth,
  HiOutlineHome,
  HiOutlineUserGroup,
} from 'react-icons/hi2';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from '../components/ThemeToggle';
import NotificationBell from '../components/NotificationBell';
import GlobalSearch from '../components/GlobalSearch';
import MobileNav from '../components/MobileNav';

const nav = [
  { to: '/dashboard', label: 'Dashboard', icon: HiOutlineHome },
  { to: '/semesters', label: 'Semesters', icon: HiOutlineClipboardDocumentList },
  { to: '/attendance', label: 'Attendance', icon: HiOutlineCheckBadge },
  { to: '/calendar', label: 'Calendar', icon: HiOutlineCalendarDays },
  { to: '/placement', label: 'Placement', icon: HiOutlineBriefcase },
  { to: '/core-subjects', label: 'Branch Prep', icon: HiOutlineAcademicCap },
  { to: '/friends', label: 'Friends', icon: HiOutlineUserGroup },
  { to: '/analytics', label: 'Analytics', icon: HiOutlineChartBar },
  { to: '/profile', label: 'Profile', icon: HiOutlineCog6Tooth },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[var(--color-surface)] text-[var(--color-ink)] dark:bg-[var(--color-dark-surface)] dark:text-[var(--color-dark-ink)]">
      <div className="mx-auto flex min-h-screen max-w-7xl">
        <aside className="hidden w-64 shrink-0 border-r border-[var(--color-line)] bg-[var(--color-panel)]/80 p-5 backdrop-blur dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)]/80 md:block">
          <div className="mb-8 font-display text-xl font-semibold text-teal-800 dark:text-teal-300">
            Academic Tracker
          </div>
          <nav className="space-y-1">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                    isActive
                      ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/50 dark:text-teal-200'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/60',
                  ].join(' ')
                }
              >
                <item.icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
          <header className="flex items-center justify-between gap-3 border-b border-[var(--color-line)] bg-[var(--color-panel)]/90 px-4 py-3 backdrop-blur dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)]/90 sm:px-6">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                Signed in
              </p>
              <p className="truncate font-medium">{user?.name}</p>
            </div>
            <GlobalSearch />
            <div className="flex items-center gap-2">
              <NotificationBell />
              <ThemeToggle />
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-teal-600 hover:text-teal-700 dark:border-[var(--color-dark-line)] dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-teal-300"
              >
                <HiOutlineArrowRightOnRectangle className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
