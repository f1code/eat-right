import { useLiveQuery } from 'dexie-react-hooks';
import { useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { starterRecipes } from '../data/starterRecipes';
import { db } from '../db/db';
import { getSettings, getWeek } from '../db/repo';
import { toISODate, weekStartOf } from '../domain/dates';
import { weekPoints } from '../domain/points';

function onClockCheck(check: () => void) {
  const timer = setInterval(check, 30_000);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('pageshow', check);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('pageshow', check);
  };
}
export const useToday = () => useSyncExternalStore(onClockCheck, () => toISODate(new Date()));

/** Undefined until loaded. */
export function useWeek(date: string, today: string) {
  const weekStart = weekStartOf(date);
  const week = useLiveQuery(() => getWeek(weekStart), [weekStart]);
  // The live query still holds the previous week's rows right after `weekStart` changes.
  return week?.weekStart === weekStart ? { ...week, today, ...weekPoints({ ...week, today }) } : undefined;
}
export type WeekView = NonNullable<ReturnType<typeof useWeek>>;

export const useSettings = () => useLiveQuery(getSettings);
export const usePantry = () => useLiveQuery(() => db.pantry.toCollection().sortBy('addedAt'));
export function useRecipes() {
  const mine = useLiveQuery(() => db.recipes.toArray());
  return mine && [...mine, ...starterRecipes];
}

export function useGoBack(fallback = '/') {
  const navigate = useNavigate();
  const { key } = useLocation();
  // Either marks the first page of this visit: there is no screen of ours behind it.
  const first = key === 'default' || window.history.state?.idx === 0;
  return () => void (first ? navigate(fallback, { replace: true }) : navigate(-1));
}
