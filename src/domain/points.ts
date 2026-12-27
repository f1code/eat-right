import { addDays, weekDays } from './dates';
import type { Entry, Hold } from './types';

export const DEFAULT_BUDGET = 12;
export const MIN_BUDGET = 1;
export const MAX_BUDGET = 30;
export const MAX_HOLD = 9;

export interface WeekInput {
  weekStart: string;
  budget: number;
  entries: Pick<Entry, 'date' | 'level'>[];
  holds: Pick<Hold, 'date' | 'points'>[];
  today: string;
}
export interface WeekPoints { budget: number; spent: number; held: number; free: number }

export const pointsOn = (entries: WeekInput['entries'], date: string) =>
  entries.reduce((sum, e) => (e.date === date ? sum + e.level : sum), 0);

export const holdRemaining = (hold: WeekInput['holds'][number], entries: WeekInput['entries'], today: string) =>
  hold.date < today ? 0 : Math.max(0, hold.points - pointsOn(entries, hold.date));

export function weekPoints({ weekStart, budget, entries, holds, today }: WeekInput): WeekPoints {
  const end = addDays(weekStart, 6);
  const inWeek = (x: { date: string }) => x.date >= weekStart && x.date <= end;
  const spent = entries.filter(inWeek).reduce((sum, e) => sum + e.level, 0);
  const held = holds.filter(inWeek).reduce((sum, h) => sum + holdRemaining(h, entries, today), 0);
  return { budget, spent, held, free: budget - spent - held };
}

/** Hold sizes the user may pick for `date`, replacing any hold already there. */
export function validHoldValues(week: WeekInput, date: string): number[] {
  if (date < week.today || !weekDays(week.weekStart).includes(date)) return [];
  const others = week.holds.filter((h) => h.date !== date);
  const logged = pointsOn(week.entries, date);
  return Array.from({ length: MAX_HOLD }, (_, i) => i + 1).filter(
    (points) => points > logged && weekPoints({ ...week, holds: [...others, { date, points }] }).free >= 0,
  );
}

export function pips({ budget, spent, free }: WeekPoints): ('spent' | 'free' | 'held')[] {
  return Array.from({ length: budget }, (_, i) =>
    free < 0 || i < spent ? 'spent' : i < spent + free ? 'free' : 'held');
}

export function summarySentence(free: number, resetDay: string): string {
  if (free >= 6) return 'Plenty of room this week.';
  if (free >= 3) return 'Room for a treat and a little extra.';
  if (free === 2) return 'Room for one treat.';
  if (free === 1) return 'Room for a little extra.';
  if (free === 0) return 'All points used or held. On-plan meals from here.';
  return `Over by ${-free}. The week resets on ${resetDay}, and nothing carries over.`;
}

export const pointsWord = (n: number) => (n === 1 ? 'point' : 'points');
