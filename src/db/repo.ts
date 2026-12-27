import { addDays, weekStartOf } from '../domain/dates';
import { DEFAULT_BUDGET, MAX_BUDGET, MIN_BUDGET } from '../domain/points';
import type { Entry, Hold, Recipe, WeekStartDay } from '../domain/types';
import { db, type Settings } from './db';

// crypto.randomUUID needs HTTPS, which a LAN preview on a phone lacks.
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2);

export async function getSettings(): Promise<Partial<Settings>> {
  return Object.fromEntries((await db.settings.toArray()).map((s) => [s.key, s.value]));
}
export const setSetting = <K extends keyof Settings>(key: K, value: Settings[K]) => db.settings.put({ key, value });

const defaultBudget = async () => ((await db.settings.get('budget'))?.value as number | undefined) ?? DEFAULT_BUDGET;

export const DEFAULT_WEEK_START: WeekStartDay = 1;
const weekStartDay = async () => ((await db.settings.get('weekStartDay'))?.value as WeekStartDay | undefined) ?? DEFAULT_WEEK_START;

/** Stores the budget of the current week, so a later change leaves the week alone once it is past. */
export const ensureWeek = (today: string) =>
  db.transaction('rw', db.weeks, db.settings, async () => {
    const weekStart = weekStartOf(today, await weekStartDay());
    if (!(await db.weeks.get(weekStart))) await db.weeks.add({ weekStart, budget: await defaultBudget() });
  });

export const changeBudget = (delta: number, today: string) =>
  db.transaction('rw', db.weeks, db.settings, async () => {
    const budget = Math.min(MAX_BUDGET, Math.max(MIN_BUDGET, (await defaultBudget()) + delta));
    await setSetting('budget', budget);
    await db.weeks.put({ weekStart: weekStartOf(today, await weekStartDay()), budget });
  });

/** Moves each stored budget to the week that shares six days with its old one. */
export const changeWeekStart = (startDay: WeekStartDay, today: string) =>
  db.transaction('rw', db.weeks, db.settings, async () => {
    const before = await weekStartDay();
    if (startDay === before) return;
    await setSetting('weekStartDay', startDay);
    const current = weekStartOf(today, startDay);
    const past = (await db.weeks.toArray())
      .map((w) => ({ ...w, weekStart: addDays(w.weekStart, startDay - before) }))
      .filter((w) => w.weekStart < current);
    await db.weeks.clear();
    await db.weeks.bulkAdd([...past, { weekStart: current, budget: await defaultBudget() }]);
  });

/** The week that contains `date`. */
export async function getWeek(date: string) {
  const weekStart = weekStartOf(date, await weekStartDay());
  const range = [weekStart, addDays(weekStart, 6), true, true] as const;
  const [entries, holds, week, fallback] = await Promise.all([
    db.entries.where('date').between(...range).sortBy('createdAt'),
    db.holds.where('date').between(...range).toArray(),
    db.weeks.get(weekStart),
    defaultBudget(),
  ]);
  return { weekStart, entries, holds, budget: week?.budget ?? fallback };
}

export const requestPersistence = () => void navigator.storage?.persist?.().catch(() => {});

export async function addEntry(entry: Omit<Entry, 'id' | 'createdAt'>): Promise<string> {
  const id = newId();
  await db.entries.add({ ...entry, id, createdAt: Date.now() });
  if ((await db.entries.count()) === 1) requestPersistence();
  return id;
}

export const saveHold = (hold: Omit<Hold, 'id'>) =>
  db.transaction('rw', db.holds, async () => {
    const existing = await db.holds.get({ date: hold.date });
    await db.holds.put({ ...hold, id: existing?.id ?? newId() });
  });

export const addToPantry = (names: string[]) =>
  db.transaction('rw', db.pantry, async () => {
    let addedAt = Date.now();
    for (const name of names) {
      const existing = await db.pantry.get(name);
      await db.pantry.put({ name, inStock: true, addedAt: existing?.addedAt ?? addedAt++ });
    }
  });

export async function saveRecipe(recipe: Pick<Recipe, 'name' | 'ingredients' | 'level' | 'note'>, id = newId()) {
  await db.recipes.put({ ...recipe, id, source: 'mine' });
  return id;
}
