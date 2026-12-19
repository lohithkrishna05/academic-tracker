import { NavLink } from 'react-router-dom';
import {
  HiOutlineAcademicCap,
  HiOutlineBriefcase,
  HiOutlineCalendarDays,
  HiOutlineChartBar,
  HiOutlineCheckBadge,
  HiOutlineClipboardDocumentList,
  HiOutlineHome,
  HiOutlineUserGroup,
} from 'react-icons/hi2';

const items = [
  { to: '/dashboard', label: 'Home', icon: HiOutlineHome },
  { to: '/semesters', label: 'Semesters', icon: HiOutlineClipboardDocumentList },
  { to: '/attendance', label: 'Attend', icon: HiOutlineCheckBadge },
  { to: '/calendar', label: 'Calendar', icon: HiOutlineCalendarDays },
  { to: '/placement', label: 'Place', icon: HiOutlineBriefcase },
  { to: '/core-subjects', label: 'Prep', icon: HiOutlineAcademicCap },
  { to: '/friends', label: 'Friends', icon: HiOutlineUserGroup },
  { to: '/analytics', label: 'Stats', icon: HiOutlineChartBar },
];

export default function MobileNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-line)] bg-[var(--color-panel)]/95 backdrop-blur dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)]/95 md:hidden">
      <ul className="mx-auto flex max-w-7xl items-stretch justify-between gap-1 px-1 py-1">
        {items.map((item) => (
          <li key={item.to} className="flex-1">
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                [
                  'flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[10px] font-medium',
                  isActive
                    ? 'text-teal-700 dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400',
                ].join(' ')
              }
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
