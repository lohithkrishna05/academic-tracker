/** Lightweight day helpers without adding a server dependency. */
export type DayUnit = 'day' | 'month' | 'hour' | 'minute';

export interface DayJsLike {
  toDate: () => Date;
  startOf: (unit: 'day' | 'month') => DayJsLike;
  endOf: (unit: 'month') => DayJsLike;
  add: (amount: number, unit: DayUnit) => DayJsLike;
  subtract: (amount: number, unit: DayUnit) => DayJsLike;
  diff: (other: DayJsLike, unit: 'day' | 'minute') => number;
}

export function dayjs(input?: string | Date | number): DayJsLike {
  const d = input === undefined ? new Date() : new Date(input);

  const api: DayJsLike = {
    toDate: () => d,
    startOf(unit: 'day' | 'month') {
      const n = new Date(d);
      if (unit === 'day') n.setHours(0, 0, 0, 0);
      if (unit === 'month') {
        n.setDate(1);
        n.setHours(0, 0, 0, 0);
      }
      return dayjs(n);
    },
    endOf(unit: 'month') {
      const n = new Date(d);
      if (unit === 'month') {
        n.setMonth(n.getMonth() + 1, 0);
        n.setHours(23, 59, 59, 999);
      }
      return dayjs(n);
    },
    add(amount: number, unit: DayUnit) {
      const n = new Date(d);
      if (unit === 'day') n.setDate(n.getDate() + amount);
      if (unit === 'hour') n.setHours(n.getHours() + amount);
      if (unit === 'minute') n.setMinutes(n.getMinutes() + amount);
      if (unit === 'month') n.setMonth(n.getMonth() + amount);
      return dayjs(n);
    },
    subtract(amount: number, unit: DayUnit) {
      return api.add(-amount, unit);
    },
    diff(other: DayJsLike, unit: 'day' | 'minute') {
      const ms = d.getTime() - other.toDate().getTime();
      if (unit === 'day') return Math.round(ms / (24 * 60 * 60 * 1000));
      return Math.round(ms / (60 * 1000));
    },
  };

  return api;
}

export default dayjs;
