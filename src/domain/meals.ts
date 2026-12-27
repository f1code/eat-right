import { addDays } from './dates';
import type { Entry, Level, Slot } from './types';

export function defaultSlot(now: Date): Slot {
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (minutes < 10 * 60 + 30) return 'breakfast';
  if (minutes < 15 * 60) return 'lunch';
  if (minutes < 17 * 60) return 'snack';
  return 'dinner';
}

const RECENT_DAYS = 60;

export function recentMeals(entries: Entry[], today: string, max = 3): { name: string; level: Level }[] {
  const since = addDays(today, -RECENT_DAYS);
  const newestFirst = entries
    .filter((e) => e.name && e.date >= since && e.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const byName = new Map<string, { name: string; level: Level }>();
  for (const { name, level } of newestFirst) {
    const key = name.toLowerCase();
    if (!byName.has(key)) byName.set(key, { name, level });
  }
  return [...byName.values()].slice(0, max);
}

const DAY_MS = 86_400_000;

/** True when 20 or more entries exist and 30 days have passed since the last export and the last dismissal. */
export const backupDue = (entryCount: number, now: number, lastExportAt = 0, dismissedAt = 0) =>
  entryCount >= 20 && now - Math.max(lastExportAt, dismissedAt) > 30 * DAY_MS;
