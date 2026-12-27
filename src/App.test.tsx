import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { eraseAll } from './db/backup';
import { db } from './db/db';
import { seedDemoData } from './db/demo';
import { addEntry, setSetting } from './db/repo';
import { addDays } from './domain/dates';
import type { Level } from './domain/types';

const THU = '2026-12-17';
const SAT = '2026-12-19';
const user = userEvent.setup();
const setClock = (iso: string, time = '18:00') => vi.setSystemTime(new Date(`${iso}T${time}:00`));
const open = (path = '/') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const tap = async (role: string, name: string | RegExp) => user.click(await screen.findByRole(role, { name }));
const meal = (date: string, level: Level, name = '') => addEntry({ date, slot: 'dinner', level, name });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  setClock(THU);
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
  await eraseAll();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const key of ['share', 'clipboard', 'storage']) Reflect.deleteProperty(navigator, key);
});

describe('Today', () => {
  it('logs an on-plan meal in two taps', async () => {
    open();
    await tap('link', 'Log a meal');
    expect(await screen.findByRole('button', { name: /^On plan/, pressed: true })).toBeTruthy();
    await tap('button', 'Save');
    await screen.findByRole('heading', { name: 'This week' });
    expect(await db.entries.toArray()).toMatchObject([{ date: THU, slot: 'dinner', level: 0, name: '' }]);
  });

  it.each([
    ['Thursday', THU, [], '5', ['4 spent', '5 free', '3 held for Saturday']],
    ['Saturday, +2 dinner', SAT, [2], '5', ['6 spent', '5 free', '1 held for Saturday']],
    ['Saturday, +4', SAT, [2, 2], '4', ['8 spent', '4 free']],
    ['Sunday, Saturday at +2', addDays(SAT, 1), [2], '6', ['6 spent', '6 free']],
    ['following Monday', addDays(THU, 4), [2], '12', ['0 spent', '12 free']],
  ] as const)('shows the section 5 row: %s', async (_, today, saturday, big, legend) => {
    await seedDemoData(THU);
    for (const level of saturday) await meal(SAT, level);
    setClock(today, '20:00');
    const { container } = open();
    await screen.findByText(legend[0]);
    expect(container.querySelector('.big-number')!.textContent).toBe(big);
    expect([...container.querySelectorAll('.legend span')].map((s) => s.textContent)).toEqual(legend);
  });

  it('shows an overspent week plainly', async () => {
    for (const level of [3, 3, 3, 3, 2] as const) await meal(THU, level);
    const { container } = open();
    await screen.findByText('points over');
    expect(container.querySelector('.big-number')!.textContent).toBe('2');
    expect(screen.queryByText(/free/)).toBeNull();
    expect(container.querySelectorAll('.pips .pip.spent')).toHaveLength(12);
    screen.getByText('Over by 2. The week resets on Monday, and nothing carries over.');
  });

  it('Quick +1 adds a snack and Undo removes it', async () => {
    open();
    await tap('button', 'Quick +1');
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Added +1'));
    expect(await db.entries.toArray()).toMatchObject([{ date: THU, slot: 'snack', level: 1, name: '' }]);
    await tap('button', 'Undo');
    await waitFor(async () => expect(await db.entries.count()).toBe(0));
  });

  it('shows the first-run card until dismissed', async () => {
    open();
    await screen.findByText('You have 12 points a week for extras and treats. You can change that in Settings.');
    await tap('button', 'Dismiss');
    await waitFor(() => expect(screen.queryByText(/12 points a week/)).toBeNull());
  });

  it('notes a missing backup at 20 entries', async () => {
    await setSetting('introDismissed', true);
    for (let i = 0; i < 20; i++) await meal(THU, 0);
    open();
    await screen.findByText('No backup in 30 days. You can export one in Settings.');
    await tap('button', 'Dismiss');
    await waitFor(() => expect(screen.queryByText(/No backup/)).toBeNull());
  });

  it('moves to the new week when the app becomes visible after midnight', async () => {
    await seedDemoData(THU);
    setClock('2026-12-20', '23:59');
    open();
    await screen.findByText('Sunday');
    setClock('2026-12-21', '00:01');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await screen.findByText('Monday');
    await screen.findByText('0 spent');
    await waitFor(async () => expect(await db.weeks.get('2026-12-21')).toEqual({ weekStart: '2026-12-21', budget: 12 }));
  });

  it('links each open meal to its slot', async () => {
    await seedDemoData(THU);
    open();
    await tap('link', 'Log it: dinner');
    await screen.findByRole('button', { name: 'Dinner', pressed: true });
  });
});

describe('Log', () => {
  it('previews the points left, counting the hold', async () => {
    await seedDemoData(THU);
    open('/log');
    await screen.findByText('Leaves you 5 of 12 points for the week');
    await tap('button', /^Treat/);
    await screen.findByText('Leaves you 3 of 12 points for the week');
    await meal('2026-12-14', 3);
    await screen.findByText('Leaves you 0 of 12 points for the week');
    await tap('button', /^Big one/);
    await screen.findByText('Puts you 1 over for the week');
  });

  it('fills the name and last level from a recent meal', async () => {
    await seedDemoData(THU);
    open('/log');
    await tap('button', 'Cookie');
    expect((await screen.findByLabelText<HTMLInputElement>('What was it? Optional')).value).toBe('Cookie');
    screen.getByRole('button', { name: /^A little extra/, pressed: true });
  });

  it('edits, and deletes after an inline question', async () => {
    await seedDemoData(THU);
    open();
    await tap('link', /Cookie/);
    await screen.findByRole('heading', { name: 'Edit meal' });
    await tap('button', /^Treat/);
    await tap('button', 'Save');
    await screen.findByText('5 spent');
    await tap('link', /Cookie/);
    await tap('button', 'Delete');
    screen.getByText('Delete this meal?');
    await tap('button', 'No');
    expect(document.activeElement?.textContent).toBe('Delete');
    await tap('button', 'Delete');
    await tap('button', 'Yes');
    await screen.findByText('3 spent');
  });

  it.each(['/log', '/day/2026-12-20'])('keeps the day when midnight passes with the form open, from %s', async (path) => {
    await seedDemoData(THU);
    setClock('2026-12-20', '23:58');
    open(path);
    if (path !== '/log') await tap('link', 'Log it: dinner');
    await tap('button', /^Big one/);
    setClock('2026-12-21', '00:02');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await screen.findByText('Sunday 20 Dec');
    await screen.findByText('Leaves you 5 of 12 points for that week');
    await tap('button', 'Save');
    await waitFor(async () => expect(await db.entries.where({ date: '2026-12-20' }).toArray()).toMatchObject([{ slot: 'dinner', level: 3 }]));
  });

  it('never logs on a future day', async () => {
    open(`/log?date=${addDays(THU, 1)}`);
    await tap('button', 'Save');
    await waitFor(async () => expect(await db.entries.toArray()).toMatchObject([{ date: THU }]));
  });
});

describe('Week, Day and holds', () => {
  it('shows the demo week', async () => {
    await seedDemoData(THU);
    open('/week');
    await screen.findByText('4 of 12 points spent');
    screen.getByText('5 free, 3 held');
    expect(screen.getAllByRole('link').filter((l) => l.className.includes('day')).map((l) => l.textContent)).toEqual([
      'MonAll on plan0', 'TuePizza+2', 'WedDessert+1', 'ThuCookie · today+1', 'FriNothing planned', 'SatDinner out3 held', 'SunNothing planned']);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next week' }).disabled).toBe(true);
  });

  it('keeps last week viewable and editable on Monday', async () => {
    await seedDemoData(THU);
    setClock('2026-12-21', '09:00');
    open('/week');
    await screen.findByText('0 of 12 points spent');
    await tap('link', 'Previous week');
    await screen.findByRole('heading', { name: 'Week of 14 Dec' });
    await screen.findByText('4 of 12 points spent');
    expect(screen.queryByText('Hold points for a plan')).toBeNull();
    await tap('link', /Pizza/);
    await tap('link', /Pizza/);
    await screen.findByText('Leaves you 8 of 12 points for that week');
    await tap('button', /^Big one/);
    await tap('button', 'Save');
    await tap('button', 'Back');
    await screen.findByText('5 of 12 points spent');
  });

  it('logs a missed meal on a past day', async () => {
    await seedDemoData(THU);
    open('/day/2026-12-16');
    await tap('link', 'Log it: breakfast');
    await screen.findByText('Wednesday 16 Dec');
    await tap('button', 'Save');
    await screen.findByRole('heading', { name: 'Wednesday' });
    expect(await db.entries.where({ date: '2026-12-16', slot: 'breakfast' }).count()).toBe(1);
  });

  it('creates, edits and removes a hold', async () => {
    await seedDemoData(THU);
    open('/week');
    await tap('link', 'Hold points for a plan');
    await tap('button', 'Friday');
    const enabled = () => screen.getAllByRole<HTMLButtonElement>('button', { name: /^\d$/ }).filter((b) => !b.disabled).map((b) => b.textContent);
    expect(enabled()).toEqual(['1', '2', '3', '4', '5']);
    await tap('button', 'Saturday');
    expect(enabled()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    screen.getByRole('button', { name: '3', pressed: true });
    await tap('button', 'Friday');
    await tap('button', '2');
    await user.type(screen.getByLabelText('What for? Optional'), 'Pub');
    await tap('button', 'Save');
    await tap('link', /Pub/);
    await tap('link', 'Edit hold');
    await tap('button', '4');
    await tap('button', 'Save');
    await screen.findByText('4 points held');
    await tap('button', 'Remove hold');
    await tap('link', 'Hold points');
    expect(await db.holds.count()).toBe(1);
  });

  it('keeps the draft when the day changes, unless that day has a hold', async () => {
    await seedDemoData(THU);
    open('/hold');
    await tap('button', '6');
    await user.type(screen.getByLabelText('What for? Optional'), 'Party');
    await tap('button', 'Friday');
    const label = () => screen.getByLabelText<HTMLInputElement>('What for? Optional').value;
    expect(label()).toBe('Party');
    screen.getByRole('button', { name: '5', pressed: true });
    await tap('button', 'Saturday');
    expect(label()).toBe('Dinner out');
    screen.getByRole('button', { name: '3', pressed: true });
  });

  it('disables holding when no points are free', async () => {
    for (const level of [3, 3, 3, 3] as const) await meal(THU, level);
    open('/week');
    await screen.findByText('No free points to hold this week.');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Hold points for a plan' }).disabled).toBe(true);
  });
});

describe('Cook and recipes', () => {
  it('lists the demo matches in order', async () => {
    await seedDemoData(THU);
    const { container } = open('/cook');
    await screen.findByText('5 points left this week');
    expect([...container.querySelectorAll('.result')].slice(0, 3).map((c) => c.textContent)).toEqual([
      'Spinach and feta omeletteYou have all 3 ingredientsOne of your mealsOn plan',
      'Chicken rice bowlYou have 4 of 5 · missing limeRecipeOn plan',
      'Tomato egg fried riceYou have 3 of 4 · missing spring onionRecipeOn plan']);
    await tap('button', 'Worth the points');
    await screen.findByText('Spinach and feta quiche');
    expect(screen.queryByText('Chicken rice bowl')).toBeNull();
  });

  it('adds, toggles and removes ingredients', async () => {
    open('/cook');
    await screen.findByText("Add what's in your kitchen to get ideas.");
    await tap('button', '+ Add');
    await user.type(screen.getByRole('combobox'), 'Dragon  Fruit{Enter}');
    await screen.findByText('Nothing matches yet. Add more ingredients, or ask your AI.');
    await tap('button', 'Dragon fruit');
    await screen.findByRole('button', { name: 'Dragon fruit', pressed: false });
    await tap('button', 'Edit');
    await tap('button', 'Remove dragon fruit');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Done' })).toBeNull());
    await user.type(screen.getByRole('combobox'), 'rice{Enter}');
    await screen.findByRole('button', { name: 'Rice', pressed: true });
  });

  it('adds, edits, logs and deletes an own recipe', async () => {
    open('/cook');
    await tap('link', 'Add your own');
    await user.type(await screen.findByLabelText('Name'), 'Egg rice');
    await user.type(screen.getByLabelText(/^Ingredients, /), 'Eggs, Rice, salt');
    expect(within(screen.getByRole('list', { name: 'Ingredients' })).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Eggs', 'Rice']);
    await tap('button', /^A little extra/);
    await tap('button', 'Save');
    await screen.findByText('A little extra · 1 point');
    await tap('link', 'Edit');
    await user.type(await screen.findByLabelText('Note. Optional'), 'Quick');
    await tap('button', 'Save');
    await screen.findByText('Quick');
    await tap('link', 'Log this meal');
    expect((await screen.findByLabelText<HTMLInputElement>('What was it? Optional')).value).toBe('Egg rice');
    screen.getByRole('button', { name: /^A little extra/, pressed: true });
    await tap('button', 'Cancel');
    await tap('button', 'Delete');
    await tap('button', 'Yes');
    await screen.findByRole('heading', { name: 'What can I cook?' });
    expect(await db.recipes.count()).toBe(0);
  });

  it('keeps starter recipes read-only', async () => {
    open('/recipe/starter%3Achicken-rice-bowl');
    await screen.findByRole('heading', { name: 'Chicken rice bowl' });
    expect(screen.queryByText('Edit')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
  });
});

describe('AI handoff', () => {
  const stub = (key: string, value: unknown) => Object.defineProperty(navigator, key, { value, configurable: true });
  const asks = [
    ['/log', /Ask my AI/, 'The meal: Dinner. ', 'Copied. Paste it into your AI app and add a photo.'],
    ['/cook', /Ask my AI/, 'In my kitchen: eggs, spinach, rice, chicken, tomatoes, feta.', 'Copied with your kitchen list and points left. Paste it into your AI app.'],
    ['/cook?show=worth-it', /Ask my AI/, "I have 5 points left this week and I'd like something more fun, costing at most 3.", 'Copied with your kitchen list and points left. Paste it into your AI app.'],
    ['/log?name=Pizza%20night&slot=lunch', /Ask my AI/, 'The meal: Lunch, "Pizza night". ', 'Copied. Paste it into your AI app and add a photo.'],
    ['/recipe/demo-omelette', /Ask my AI/, 'How do I make Spinach and feta omelette?', 'Copied. Paste it into your AI app.'],
  ] as const;

  it.each(asks)('%s shares its prompt', async (path, button, text) => {
    await seedDemoData(THU);
    const share = vi.fn().mockResolvedValue(undefined);
    stub('share', share);
    open(path);
    await tap('button', button);
    expect(share.mock.calls[0]![0].text).toContain(text);
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it.each(asks)('%s copies its prompt', async (path, button, text, message) => {
    await seedDemoData(THU);
    await setSetting('handoffMethod', 'copy');
    const share = vi.fn();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub('share', share);
    stub('clipboard', { writeText });
    open(path);
    await tap('button', button);
    await screen.findByText(message);
    expect(writeText.mock.calls[0]![0]).toContain(text);
    expect(share).not.toHaveBeenCalled();
  });

  it('stays quiet when the user cancels the share sheet', async () => {
    const writeText = vi.fn();
    stub('share', vi.fn().mockRejectedValue(new DOMException('', 'AbortError')));
    stub('clipboard', { writeText });
    open('/log');
    await tap('button', /Ask my AI/);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies when sharing fails', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub('share', vi.fn().mockRejectedValue(new DOMException('', 'NotAllowedError')));
    stub('clipboard', { writeText });
    open('/log');
    await tap('button', /Ask my AI/);
    await waitFor(() => expect(writeText).toHaveBeenCalled());
  });

  it('shows the prompt when nothing else works', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    stub('clipboard', undefined);
    document.execCommand = () => false;
    open('/log');
    await tap('button', /Ask my AI/);
    expect((await screen.findByLabelText<HTMLTextAreaElement>('Prompt')).value).toContain('The meal: Dinner.');
  });
});

describe('Settings', () => {
  const fileOf = (text: string) => new File([text], 'backup.json', { type: 'application/json' });

  it('steps the weekly points', async () => {
    open('/settings');
    await tap('button', 'One point more');
    await waitFor(() => expect(screen.getByLabelText('Weekly points').textContent).toBe('13'));
    expect(await db.weeks.get('2026-12-14')).toEqual({ weekStart: '2026-12-14', budget: 13 });
  });

  it('starts the week on Sunday when chosen', async () => {
    await seedDemoData(THU);
    await meal('2026-12-13', 3, 'Roast');
    const { unmount } = open('/settings');
    await screen.findByRole('button', { name: 'Monday', pressed: true });
    await tap('button', 'Sunday');
    await screen.findByRole('button', { name: 'Sunday', pressed: true });
    unmount();
    open('/week');
    await screen.findByText('7 of 12 points spent');
    screen.getByText('Resets Sunday');
    screen.getByText('Go over? The week still resets on Sunday. Nothing carries over.');
    expect([...document.querySelectorAll('.weekday')].map((d) => d.textContent)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    await tap('link', 'Previous week');
    await screen.findByRole('heading', { name: 'Week of 6 Dec' });
    await tap('link', 'Next week');
    await tap('link', 'Hold points for a plan');
    await screen.findByRole('button', { name: 'Saturday' });
    expect(screen.queryByRole('button', { name: 'Sunday' })).toBeNull();
  });

  it.each([['en-US', 'Wednesday, Dec 16'], ['ja-JP', 'Wednesday, Dec 16'], ['en-GB', 'Wednesday 16 Dec'], ['fr-FR', 'Wednesday 16 Dec']])(
    'writes dates in the order %s uses', async (language, text) => {
      vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
      open('/log?date=2026-12-16');
      await screen.findByText(text);
    });

  it('exports, erases in two steps, and imports the same data', async () => {
    await seedDemoData(THU);
    let blob: Blob | undefined;
    const names: string[] = [];
    URL.createObjectURL = (b) => { blob = b as Blob; return 'blob:x'; };
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download); });
    open('/settings');
    await tap('button', 'Export backup');
    await waitFor(() => expect(names).toEqual([`eat-right-backup-${THU}.json`]));
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(blob!);
    });
    const entries = await db.entries.toArray();

    await tap('button', 'Erase all data');
    await tap('button', 'Yes');
    expect(await db.entries.count()).toBe(entries.length);
    await tap('button', 'Yes');
    await waitFor(async () => expect(await db.entries.count()).toBe(0));

    await user.upload(screen.getByLabelText('Import backup'), fileOf(text));
    await screen.findByText('Replace all data on this device with the backup from 17 Dec 2026?');
    expect(await db.entries.count()).toBe(0);
    await tap('button', 'Yes');
    await screen.findByText('Backup restored');
    expect(await db.entries.toArray()).toEqual(entries);
  });

  it('refuses a file it cannot read', async () => {
    await seedDemoData(THU);
    open('/settings');
    await user.upload(await screen.findByLabelText('Import backup'), fileOf('{"app":"other"}'));
    await screen.findByText("This file isn't an Eat Right backup this version can read.");
    expect(await db.entries.count()).toBe(10);
  });

  it('says whether storage is protected', async () => {
    Object.defineProperty(navigator, 'storage', { value: { persisted: async () => true }, configurable: true });
    open('/settings');
    await screen.findByText(/^Storage is protected/);
    screen.getByText('Your data stays on this device.');
    screen.getByText('Version 0.1.0');
  });
});
