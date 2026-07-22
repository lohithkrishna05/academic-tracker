import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { HiOutlineBell } from 'react-icons/hi2';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import type { Notification } from '../types/models';
import { apiError } from '../utils/ui';
import toast from 'react-hot-toast';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const load = async () => {
    try {
      const res = await listNotifications();
      setItems(res.data.notifications);
      setUnread(res.data.unreadCount);
    } catch {
      /* silent on header poll */
    }
  };

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), 60000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const onMarkRead = async (n: Notification) => {
    if (n.isRead) return;
    try {
      await markNotificationRead(n._id);
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not mark read'));
    }
  };

  const onMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      await load();
    } catch (err) {
      toast.error(apiError(err, 'Could not mark all read'));
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void load();
        }}
        className="relative rounded-lg border border-[var(--color-line)] p-2 text-slate-600 transition hover:border-teal-600 hover:text-teal-700 dark:border-[var(--color-dark-line)] dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-teal-300"
      >
        <HiOutlineBell className="h-5 w-5" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-700 px-1 text-[10px] font-bold text-white dark:bg-teal-400 dark:text-slate-950">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-[var(--color-line)] bg-[var(--color-panel)] shadow-lg dark:border-[var(--color-dark-line)] dark:bg-[var(--color-dark-panel)] sm:w-96">
          <div className="flex items-center justify-between border-b border-[var(--color-line)] px-3 py-2 dark:border-[var(--color-dark-line)]">
            <p className="text-sm font-semibold">Notifications</p>
            {unread > 0 ? (
              <button
                type="button"
                className="text-xs text-teal-700 hover:underline dark:text-teal-300"
                onClick={() => void onMarkAll()}
              >
                Mark all read
              </button>
            ) : null}
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {items.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-slate-500">No notifications</li>
            ) : (
              items.map((n) => (
                <li key={n._id}>
                  <button
                    type="button"
                    className={[
                      'block w-full px-3 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50',
                      n.isRead ? '' : 'bg-teal-50/50 dark:bg-teal-950/20',
                    ].join(' ')}
                    onClick={() => void onMarkRead(n)}
                  >
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{n.message}</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400">
                        {dayjs(n.createdAt).format('MMM D, h:mm A')}
                      </span>
                      {n.link ? (
                        <Link
                          to={n.link}
                          className="text-[10px] text-teal-700 hover:underline dark:text-teal-300"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Open
                        </Link>
                      ) : null}
                    </div>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
