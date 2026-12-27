export type Level = 0 | 1 | 2 | 3;
export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface Entry { id: string; date: string; slot: Slot; level: Level; name: string; createdAt: number }
export interface Hold { id: string; date: string; points: number; label: string }
/** As in `Date.getDay()`: 0 is Sunday, 1 is Monday. */
export type WeekStartDay = 0 | 1;

export interface WeekRecord { weekStart: string; budget: number }
export interface PantryItem { name: string; inStock: boolean; addedAt: number }
export interface Recipe { id: string; name: string; ingredients: string[]; level: Level; note: string; source: 'starter' | 'mine' }

export const LEVELS: { level: Level; label: string; description: string }[] = [
  { level: 0, label: 'On plan', description: 'A normal, everyday meal' },
  { level: 1, label: 'A little extra', description: 'Bigger portion, dessert or a drink' },
  { level: 2, label: 'Treat', description: 'Pizza, burger, takeaway' },
  { level: 3, label: 'Big one', description: 'A feast or a night out' },
];
export const levelLabel = (level: Level) => LEVELS[level]!.label;

export const SLOTS: Slot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
export const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const NAME_MAX = 60;
