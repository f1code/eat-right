import { beforeEach, describe, expect, it, vi } from 'vitest';
import { weekPoints } from '../domain/points';
import { createBackup, eraseAll, parseBackup, restoreBackup } from './backup';
import { db } from './db';
import { seedDemoData } from './demo';
import { addEntry, addToPantry, changeBudget, changeWeekStart, ensureWeek, getSettings, getWeek, saveHold } from './repo';

const THU = '2026-12-17';
const MON = '2026-12-14';
const dump = async () => Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()])));

beforeEach(eraseAll);

it('saves and reads entries by week', async () => {
  const meal = { slot: 'dinner', level: 2, name: 'Pizza' } as const;
  const id = await addEntry({ ...meal, date: '2026-12-20' });
  await addEntry({ ...meal, date: '2026-12-21' });
  expect((await getWeek(MON)).entries).toEqual([{ ...meal, id, date: '2026-12-20', createdAt: expect.any(Number) }]);
});

it('asks for persistent storage after the first entry only', async () => {
  const persist = vi.fn().mockResolvedValue(true);
  vi.stubGlobal('navigator', { storage: { persist } });
  await addEntry({ date: THU, slot: 'lunch', level: 0, name: '' });
  await addEntry({ date: THU, slot: 'dinner', level: 0, name: '' });
  vi.unstubAllGlobals();
  expect(persist).toHaveBeenCalledTimes(1);
});

it('asks for persistent storage after a restore', async () => {
  const backup = await createBackup(new Date());
  const persist = vi.fn().mockResolvedValue(true);
  vi.stubGlobal('navigator', { storage: { persist } });
  await restoreBackup(backup);
  vi.unstubAllGlobals();
  expect(persist).toHaveBeenCalledTimes(1);
});

it('keeps one hold per day', async () => {
  await saveHold({ date: THU, points: 3, label: 'a' });
  await saveHold({ date: THU, points: 5, label: 'b' });
  expect(await db.holds.toArray()).toMatchObject([{ date: THU, points: 5, label: 'b' }]);
});

it('changes the budget for the current week and default, not for past weeks', async () => {
  await ensureWeek('2026-12-10');
  await ensureWeek(THU);
  await changeBudget(3, THU);
  expect((await getWeek('2026-12-07')).budget).toBe(12);
  expect((await getWeek(MON)).budget).toBe(15);
  expect((await getWeek('2026-11-30')).budget).toBe(15);
  await changeBudget(99, THU);
  expect((await getSettings()).budget).toBe(30);
  await changeBudget(-99, THU);
  expect((await getSettings()).budget).toBe(1);
});

describe('changing the week start', () => {
  const weeks = async () => (await db.weeks.toArray()).map((w) => [w.weekStart, w.budget]);

  it('keeps past budgets with their weeks, there and back', async () => {
    await ensureWeek('2026-12-10');
    await ensureWeek(THU);
    await changeBudget(3, THU);
    await changeWeekStart(0, THU);
    expect(await weeks()).toEqual([['2026-12-06', 12], ['2026-12-13', 15]]);
    await changeWeekStart(0, THU);
    expect(await weeks()).toEqual([['2026-12-06', 12], ['2026-12-13', 15]]);
    await changeWeekStart(1, THU);
    expect(await weeks()).toEqual([['2026-12-07', 12], [MON, 15]]);
  });

  it('leaves no stored budget for a future week when changed on a Sunday', async () => {
    const SUN = '2026-12-20';
    await ensureWeek(SUN);
    await changeWeekStart(0, SUN);
    expect(await weeks()).toEqual([['2026-12-13', 12], [SUN, 12]]);
    await changeWeekStart(1, SUN);
    expect(await weeks()).toEqual([[MON, 12]]);
    await changeBudget(2, SUN);
    await ensureWeek('2026-12-21');
    expect(await weeks()).toEqual([[MON, 14], ['2026-12-21', 14]]);
  });

  it('survives a backup and restore, and refuses other days', async () => {
    await changeWeekStart(0, THU);
    const backup = await createBackup(new Date());
    await eraseAll();
    await restoreBackup(parseBackup(JSON.stringify(backup))!);
    expect((await getSettings()).weekStartDay).toBe(0);
    backup.data.settings = [{ key: 'weekStartDay', value: 3 }];
    expect(parseBackup(JSON.stringify(backup))).toBeNull();
  });
});

it('puts a known ingredient back in stock without moving it', async () => {
  await addToPantry(['eggs', 'rice']);
  const before = await db.pantry.get('eggs');
  await db.pantry.update('eggs', { inStock: false });
  await addToPantry(['eggs']);
  expect(await db.pantry.get('eggs')).toEqual(before);
});

it('seeds the section 5 week', async () => {
  await seedDemoData(THU);
  expect(weekPoints({ ...(await getWeek(MON)), today: THU })).toEqual({ budget: 12, spent: 4, held: 3, free: 5 });
});

describe('backup', () => {
  it('restores the same data after export, erase, import', async () => {
    await seedDemoData(THU);
    const file = JSON.stringify(await createBackup(new Date('2026-12-17T18:00:00')));
    const before = await dump();
    await eraseAll();
    expect(Object.values(await dump()).flat()).toEqual([]);
    await restoreBackup(parseBackup(file)!);
    expect(await dump()).toEqual(before);
  });

  it('refuses files it cannot read', async () => {
    await seedDemoData(THU);
    const good = await createBackup(new Date());
    const refused = (change: object) => expect(parseBackup(JSON.stringify({ ...good, ...change }))).toBeNull();
    expect(parseBackup('not json')).toBeNull();
    expect(parseBackup('null')).toBeNull();
    refused({ app: 'other' });
    refused({ schemaVersion: 2 });
    refused({ schemaVersion: '1' });
    refused({ data: undefined });
    for (const table of Object.keys(good.data)) refused({ data: { ...good.data, [table]: undefined } });
    refused({ data: { ...good.data, entries: [{ id: 'x', date: '2026-02-30', slot: 'lunch', level: 0, name: '', createdAt: 1 }] } });
    refused({ data: { ...good.data, settings: [{ key: 'budget', value: 'lots' }] } });
    refused({ data: { ...good.data, settings: [{ key: 'constructor', value: 1 }] } });
  });

  it('keeps existing data when a restore fails part-way', async () => {
    await seedDemoData(THU);
    const backup = await createBackup(new Date());
    const before = await dump();
    const hold = backup.data.holds![0]!;
    await expect(restoreBackup({ ...backup, data: { ...backup.data, holds: [hold, { ...hold, id: 'same-day' }] } })).rejects.toThrow();
    expect(await dump()).toEqual(before);
  });
});

// The browser tests import this file through Settings; regenerate it with `npm test -- -u`.
it('writes the browser test fixture from the demo data', async () => {
  await seedDemoData(THU);
  const backup = await createBackup(new Date('2026-12-17T17:00:00Z'));
  backup.data.entries!.forEach((e, i) => (e.createdAt = i));
  backup.data.pantry!.forEach((p) => (p.addedAt = (p.addedAt as number) % 1000));
  await expect(JSON.stringify(backup, null, 2)).toMatchFileSnapshot('../../e2e/demo-backup.json');
});
