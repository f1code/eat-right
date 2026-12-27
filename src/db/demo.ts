import { addDays } from '../domain/dates';
import type { Level, Slot } from '../domain/types';
import { eraseAll } from './backup';
import { db } from './db';
import { ensureWeek } from './repo';

const HOURS: Record<Slot, number> = { breakfast: 8, lunch: 12, snack: 16, dinner: 19 };

/** Replaces all data with the design reference's sample. `thursday` is the day it treats as today. */
export async function seedDemoData(thursday: string) {
  const meals: [offset: number, slot: Slot, level: Level, name: string][] = [
    [-3, 'breakfast', 0, 'Porridge'], [-3, 'lunch', 0, 'Lentil soup'], [-3, 'dinner', 0, 'Pasta pesto'],
    [-2, 'lunch', 0, 'Chicken wrap'], [-2, 'dinner', 2, 'Pizza'],
    [-1, 'lunch', 0, 'Greek salad'], [-1, 'dinner', 1, 'Dessert'],
    [0, 'breakfast', 0, 'Yoghurt and fruit'], [0, 'lunch', 0, 'Chicken wrap'], [0, 'snack', 1, 'Cookie'],
  ];
  const at = (date: string, hour: number) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).getTime();

  await eraseAll();
  await ensureWeek(thursday);
  await db.entries.bulkAdd(meals.map(([offset, slot, level, name], i) => {
    const date = addDays(thursday, offset);
    return { id: `demo-${i}`, date, slot, level, name, createdAt: at(date, HOURS[slot]) };
  }));
  await db.holds.add({ id: 'demo-hold', date: addDays(thursday, 2), points: 3, label: 'Dinner out' });
  await db.pantry.bulkAdd(['eggs', 'spinach', 'rice', 'chicken', 'tomatoes', 'feta']
    .map((name, i) => ({ name, inStock: true, addedAt: at(thursday, 7) + i })));
  await db.recipes.add({
    id: 'demo-omelette', name: 'Spinach and feta omelette', ingredients: ['eggs', 'spinach', 'feta'], level: 0, note: '', source: 'mine',
  });
  await db.settings.bulkPut([{ key: 'introDismissed', value: true }]);
}
