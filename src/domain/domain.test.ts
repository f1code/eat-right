import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, dayMonth, isISODate, toISODate, weekDays, weekStartOf, weekdayName } from './dates';
import { backupDue, defaultSlot, recentMeals } from './meals';
import { pips, summarySentence, validHoldValues, weekPoints, type WeekInput } from './points';
import type { Entry, Level } from './types';

const MON = '2026-12-14';
const [, TUE, WED, THU, FRI, SAT, SUN] = weekDays(MON) as [string, string, string, string, string, string, string];

const e = (date: string, level: Level) => ({ date, level });
const base = [e(MON, 0), e(TUE, 2), e(WED, 1), e(THU, 0), e(THU, 1)];
const week = (today: string, entries = base, holds = [{ date: SAT, points: 3 }]): WeekInput =>
  ({ weekStart: MON, budget: 12, entries, holds, today });

describe('section 5 worked examples', () => {
  it.each([
    ['Thursday', week(THU), 4, 3, 5],
    ['Saturday after a +2 dinner', week(SAT, [...base, e(SAT, 2)]), 6, 1, 5],
    ['Saturday after +4', week(SAT, [...base, e(SAT, 2), e(SAT, 2)]), 8, 0, 4],
    ['Sunday, Saturday ended at +2', week(SUN, [...base, e(SAT, 2)]), 6, 0, 6],
    ['14 points and no holds', week(THU, [e(MON, 3), e(MON, 3), e(TUE, 3), e(TUE, 3), e(WED, 2)], []), 14, 0, -2],
    ['the following Monday', { ...week(addDays(MON, 7)), weekStart: addDays(MON, 7) }, 0, 0, 12],
  ])('%s', (_, input, spent, held, free) => {
    expect(weekPoints(input)).toEqual({ budget: 12, spent, held, free });
  });

  it('gives the valid hold values', () => {
    expect(validHoldValues(week(THU), FRI)).toEqual([1, 2, 3, 4, 5]);
    expect(validHoldValues(week(THU), SAT)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('needs a hold larger than the points already logged that day', () => {
    expect(validHoldValues(week(THU, base, []), THU)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('gives no hold values for past days, other weeks, or a used-up week', () => {
    expect(validHoldValues(week(THU), WED)).toEqual([]);
    expect(validHoldValues(week(THU), addDays(SUN, 1))).toEqual([]);
    expect(validHoldValues({ ...week(THU), budget: 7 }, FRI)).toEqual([]);
  });

  it('ignores holds in earlier weeks', () => {
    expect(weekPoints(week(addDays(MON, 7))).held).toBe(0);
  });
});

describe('pip bar', () => {
  it('orders spent, free, held', () => {
    expect(pips(weekPoints(week(THU))).join()).toBe(
      [...Array(4).fill('spent'), ...Array(5).fill('free'), ...Array(3).fill('held')].join());
  });
  it('is all spent when over', () => {
    expect(pips({ budget: 12, spent: 11, held: 3, free: -2 })).toEqual(Array(12).fill('spent'));
  });
});

it.each([
  [12, 'Plenty of room this week.'], [6, 'Plenty of room this week.'],
  [5, 'Room for a treat and a little extra.'], [3, 'Room for a treat and a little extra.'],
  [2, 'Room for one treat.'], [1, 'Room for a little extra.'],
  [0, 'All points used or held. On-plan meals from here.'],
  [-2, 'Over by 2. The week resets on Monday, and nothing carries over.'],
])('summary for F = %i', (free, sentence) => expect(summarySentence(free, 'Monday')).toBe(sentence));

describe('weeks', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('runs Monday to Sunday', () => {
    expect(weekStartOf(SUN, 1)).toBe(MON);
    expect(weekStartOf(MON, 1)).toBe(MON);
    expect(weekStartOf(addDays(SUN, 1), 1)).toBe('2026-12-21');
    expect(weekStartOf('2027-01-01', 1)).toBe('2026-12-28');
    expect(weekdayName(SUN)).toBe('Sunday');
    expect(dayMonth(MON, false)).toBe('14 Dec');
    expect(dayMonth(MON, true)).toBe('Dec 14');
  });

  it('can run Sunday to Saturday', () => {
    expect([addDays(MON, -1), MON, SAT, SUN].map((d) => weekStartOf(d, 0))).toEqual(['2026-12-13', '2026-12-13', '2026-12-13', SUN]);
    expect(summarySentence(-1, weekdayName(SUN))).toBe('Over by 1. The week resets on Sunday, and nothing carries over.');
  });

  it('uses the local date late at night and just after midnight', () => {
    expect(toISODate(new Date(2026, 11, 20, 23, 59, 59))).toBe(SUN);
    expect(toISODate(new Date(2026, 11, 21, 0, 0, 0))).toBe('2026-12-21');
  });

  it.each([
    ['Europe/Paris', '2026-03-23', '2026-03-29'], ['Europe/Paris', '2026-10-19', '2026-10-25'],
    ['America/New_York', '2026-03-02', '2026-03-08'], ['America/New_York', '2026-10-26', '2026-11-01'],
  ])('handles the clock change in %s, week of %s', (tz, monday, changeDay) => {
    vi.stubEnv('TZ', tz);
    const noon = (iso: string) => new Date(`${iso}T12:00:00`).getTimezoneOffset();
    expect(noon(monday)).not.toBe(noon(changeDay));
    const days = weekDays(monday);
    expect(new Set(days).size).toBe(7);
    expect(days[6]).toBe(changeDay);
    expect(days.map((d) => weekStartOf(d, 1))).toEqual(Array(7).fill(monday));
    expect(weekStartOf(addDays(changeDay, 1), 1)).toBe(addDays(monday, 7));
    expect(addDays(addDays(monday, 7), -7)).toBe(monday);
  });

  it('rejects dates that do not exist', () => {
    expect(['2026-02-30', '2026-1-1', 'today', undefined, '2026-12-14'].map(isISODate))
      .toEqual([false, false, false, false, true]);
  });
});

describe('meals', () => {
  it.each([[0, 0, 'breakfast'], [10, 29, 'breakfast'], [10, 30, 'lunch'], [14, 59, 'lunch'],
    [15, 0, 'snack'], [16, 59, 'snack'], [17, 0, 'dinner'], [23, 59, 'dinner']])(
    'default slot at %i:%i is %s', (h, m, slot) => expect(defaultSlot(new Date(2026, 11, 17, h, m))).toBe(slot));

  it('lists the latest distinct names from 60 days with their last level', () => {
    const entry = (date: string, name: string, level: Level, createdAt: number): Entry =>
      ({ id: `${createdAt}`, date, slot: 'dinner', name, level, createdAt });
    expect(recentMeals([
      entry(addDays(THU, -61), 'Too old', 1, 1), entry(TUE, 'Pizza', 1, 2), entry(WED, 'pizza', 2, 3),
      entry(THU, '', 0, 4), entry(THU, 'Soup', 0, 5), entry(MON, 'Curry', 0, 6), entry(MON, 'Stew', 0, 5),
    ], THU)).toEqual([{ name: 'Soup', level: 0 }, { name: 'pizza', level: 2 }, { name: 'Curry', level: 0 }]);
  });

  it('asks for a backup after 30 days and 20 entries', () => {
    const now = 100 * 86_400_000;
    const daysAgo = (n: number) => now - n * 86_400_000;
    expect(backupDue(20, now)).toBe(true);
    expect(backupDue(19, now)).toBe(false);
    expect(backupDue(20, now, daysAgo(29))).toBe(false);
    expect(backupDue(20, now, daysAgo(31))).toBe(true);
    expect(backupDue(20, now, daysAgo(31), daysAgo(2))).toBe(false);
  });
});
