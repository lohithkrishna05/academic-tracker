import { useEffect, useMemo, useState } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import toast from 'react-hot-toast';
import { getCalendar } from '../services/metaService';
import type { CalendarEvent } from '../types/models';
import { apiError, btnGhost, btnPrimary, panelClass } from '../utils/ui';

type View = 'day' | 'week' | 'month';

function rangeFor(view: View, cursor: Dayjs) {
  if (view === 'day') {
    return { start: cursor.startOf('day'), end: cursor.endOf('day') };
  }
  if (view === 'week') {
    return { start: cursor.startOf('week'), end: cursor.endOf('week') };
  }
  return { start: cursor.startOf('month'), end: cursor.endOf('month') };
}

export default function CalendarPage() {
  const [view, setView] = useState<View>('month');
  const [cursor, setCursor] = useState(() => dayjs());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const range = useMemo(() => rangeFor(view, cursor), [view, cursor]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await getCalendar({
          start: range.start.toISOString(),
          end: range.end.toISOString(),
        });
        setEvents(res.data.events);
      } catch (err) {
        toast.error(apiError(err, 'Failed to load calendar'));
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [range.start, range.end]);

  const days = useMemo(() => {
    if (view === 'day') return [cursor.startOf('day')];
    if (view === 'week') {
      return Array.from({ length: 7 }, (_, i) => range.start.add(i, 'day'));
    }
    const start = cursor.startOf('month').startOf('week');
    const end = cursor.endOf('month').endOf('week');
    const list: Dayjs[] = [];
    let d = start;
    while (d.isBefore(end) || d.isSame(end, 'day')) {
      list.push(d);
      d = d.add(1, 'day');
    }
    return list;
  }, [view, cursor, range.start]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    events.forEach((e) => {
      const key = dayjs(e.date).format('YYYY-MM-DD');
      const arr = map.get(key) || [];
      arr.push(e);
      map.set(key, arr);
    });
    return map;
  }, [events]);

  const shift = (dir: -1 | 1) => {
    if (view === 'day') setCursor((c) => c.add(dir, 'day'));
    else if (view === 'week') setCursor((c) => c.add(dir, 'week'));
    else setCursor((c) => c.add(dir, 'month'));
  };

  const title =
    view === 'day'
      ? cursor.format('dddd, MMM D, YYYY')
      : view === 'week'
        ? `${range.start.format('MMM D')} – ${range.end.format('MMM D, YYYY')}`
        : cursor.format('MMMM YYYY');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Calendar</h1>
          <p className="mt-1 text-slate-500 dark:text-slate-400">
            Assignments, exams, and placement deadlines.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['day', 'week', 'month'] as View[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={view === v ? btnPrimary : btnGhost}
            >
              {v[0].toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" className={btnGhost} onClick={() => shift(-1)}>
            ←
          </button>
          <button type="button" className={btnGhost} onClick={() => setCursor(dayjs())}>
            Today
          </button>
          <button type="button" className={btnGhost} onClick={() => shift(1)}>
            →
          </button>
        </div>
        <p className="font-semibold">{title}</p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : view === 'month' ? (
        <div className={panelClass}>
          <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const key = d.format('YYYY-MM-DD');
              const dayEvents = eventsByDay.get(key) || [];
              const inMonth = d.month() === cursor.month();
              const isToday = d.isSame(dayjs(), 'day');
              return (
                <div
                  key={key}
                  className={[
                    'min-h-24 rounded-lg border border-[var(--color-line)] p-1.5 dark:border-[var(--color-dark-line)]',
                    inMonth ? '' : 'opacity-40',
                    isToday ? 'bg-teal-50 dark:bg-teal-950/30' : '',
                  ].join(' ')}
                >
                  <p className="text-xs font-medium">{d.date()}</p>
                  <div className="mt-1 space-y-0.5">
                    {dayEvents.slice(0, 3).map((e) => (
                      <div
                        key={`${e.source}-${e.id}`}
                        className="truncate rounded px-1 py-0.5 text-[10px] text-white"
                        style={{ backgroundColor: e.color }}
                        title={e.title}
                      >
                        {e.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 ? (
                      <p className="text-[10px] text-slate-500">+{dayEvents.length - 3} more</p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {days.map((d) => {
            const key = d.format('YYYY-MM-DD');
            const dayEvents = eventsByDay.get(key) || [];
            return (
              <div key={key} className={panelClass}>
                <h3 className="font-semibold">{d.format('dddd, MMM D')}</h3>
                {dayEvents.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">No events</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {dayEvents.map((e) => (
                      <li key={`${e.source}-${e.id}`} className="flex items-center gap-3 text-sm">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: e.color }}
                        />
                        <div>
                          <p className="font-medium">{e.title}</p>
                          <p className="text-xs capitalize text-slate-500">
                            {e.source} · {e.type} · {dayjs(e.date).format('h:mm A')}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
