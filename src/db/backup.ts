import { isISODate } from '../domain/dates';
import { MAX_BUDGET, MAX_HOLD, MIN_BUDGET } from '../domain/points';
import { SLOTS } from '../domain/types';
import { db, SCHEMA_VERSION } from './db';
import { requestPersistence, setSetting } from './repo';

type Row = Record<string, unknown>;
export interface Backup { app: 'eat-right'; schemaVersion: number; exportedAt: string; data: Record<string, Row[]> }

const text = (v: unknown) => typeof v === 'string';
const key = (v: unknown) => typeof v === 'string' && v !== '';
const time = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const int = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

const settingChecks: Record<string, (v: unknown) => boolean> = {
  budget: (v) => int(v, MIN_BUDGET, MAX_BUDGET),
  weekStartDay: (v) => v === 0 || v === 1,
  handoffMethod: (v) => v === 'share' || v === 'copy',
  lastExportAt: time,
  backupNoteDismissedAt: time,
  introDismissed: (v) => typeof v === 'boolean',
};

const rowChecks: Record<string, (r: Row) => boolean> = {
  entries: (r) => key(r.id) && isISODate(r.date) && SLOTS.some((s) => s === r.slot) && int(r.level, 0, 3) && text(r.name) && time(r.createdAt),
  holds: (r) => key(r.id) && isISODate(r.date) && int(r.points, 1, MAX_HOLD) && text(r.label),
  weeks: (r) => isISODate(r.weekStart) && int(r.budget, MIN_BUDGET, MAX_BUDGET),
  pantry: (r) => key(r.name) && typeof r.inStock === 'boolean' && time(r.addedAt),
  recipes: (r) => key(r.id) && text(r.name) && Array.isArray(r.ingredients) && r.ingredients.every(text) && int(r.level, 0, 3) && text(r.note) && r.source === 'mine',
  settings: (r) => typeof r.key === 'string' && Object.hasOwn(settingChecks, r.key) && settingChecks[r.key]!(r.value),
};

const isObject = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Returns null for anything this version can't restore in full. */
export function parseBackup(json: string): Backup | null {
  let file: unknown;
  try {
    file = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObject(file) || file.app !== 'eat-right' || !int(file.schemaVersion, 1, SCHEMA_VERSION) || !isObject(file.data)) return null;
  const data = file.data;
  const valid = Object.entries(rowChecks).every(([table, check]) => {
    const rows = data[table];
    return Array.isArray(rows) && rows.every((r) => isObject(r) && check(r));
  });
  return valid ? (file as unknown as Backup) : null;
}

export const createBackup = (now: Date): Promise<Backup> =>
  db.transaction('rw', db.tables, async () => {
    // Set first, so the file itself records the export and a restore doesn't ask for a new one.
    await setSetting('lastExportAt', now.getTime());
    const data: Backup['data'] = {};
    for (const table of db.tables) data[table.name] = await table.toArray();
    return { app: 'eat-right', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), data };
  });

export const eraseAll = () =>
  db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear();
  });

/** One transaction: if any row is refused, the existing data stays. */
export async function restoreBackup(backup: Backup) {
  await db.transaction('rw', db.tables, async () => {
    await eraseAll();
    for (const table of db.tables) await table.bulkAdd(backup.data[table.name]!);
  });
  requestPersistence();
}
