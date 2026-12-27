import type { WeekStartDay } from './types';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};

export const isISODate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISODate(parse(s)) === s;

export const addDays = (iso: string, n: number) => {
  const d = parse(iso);
  // Calendar arithmetic, not 24h steps: days around a clock change are 23 or 25 hours long.
  d.setDate(d.getDate() + n);
  return toISODate(d);
};

export const weekStartOf = (iso: string, startDay: WeekStartDay) => addDays(iso, -((parse(iso).getDay() + 7 - startDay) % 7));
export const weekDays = (weekStart: string) => WEEKDAYS.map((_, i) => addDays(weekStart, i));
export const weekdayName = (iso: string) => WEEKDAYS[parse(iso).getDay()]!;
export const dayMonth = (iso: string, monthFirst: boolean) => {
  const day = parse(iso).getDate();
  const month = MONTHS[parse(iso).getMonth()]!;
  return monthFirst ? `${month} ${day}` : `${day} ${month}`;
};
