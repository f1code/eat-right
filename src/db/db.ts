import Dexie, { type EntityTable } from 'dexie';
import type { Entry, Hold, PantryItem, Recipe, WeekRecord, WeekStartDay } from '../domain/types';

export interface Settings {
  budget: number;
  weekStartDay: WeekStartDay;
  handoffMethod: 'share' | 'copy';
  lastExportAt: number;
  introDismissed: boolean;
  backupNoteDismissedAt: number;
}
export interface SettingRow { key: keyof Settings; value: Settings[keyof Settings] }

export const SCHEMA_VERSION = 1;

export const db = new Dexie('eat-right') as Dexie & {
  entries: EntityTable<Entry, 'id'>;
  holds: EntityTable<Hold, 'id'>;
  weeks: EntityTable<WeekRecord, 'weekStart'>;
  pantry: EntityTable<PantryItem, 'name'>;
  recipes: EntityTable<Recipe, 'id'>;
  settings: EntityTable<SettingRow, 'key'>;
};

db.version(SCHEMA_VERSION).stores({
  entries: 'id, date',
  holds: 'id, &date',
  weeks: 'weekStart',
  pantry: 'name',
  recipes: 'id',
  settings: 'key',
});
