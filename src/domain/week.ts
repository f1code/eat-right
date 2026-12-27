import { levelLabel, type Entry, type Hold } from './types';

export const entryName = (e: Pick<Entry, 'name' | 'level'>) => e.name || levelLabel(e.level);
export const holdLabel = (h: Pick<Hold, 'label'>) => h.label || 'Held';

const MAX_NAMES = 2;

export function dayNote({ date, today, entries, hold }: { date: string; today: string; entries: Entry[]; hold?: Hold }) {
  const costly = entries.filter((e) => e.level > 0).map(entryName);
  if (costly.length) {
    const more = costly.length - MAX_NAMES;
    return { text: costly.slice(0, MAX_NAMES).join(', ') + (more > 0 ? ` +${more} more` : ''), quiet: false };
  }
  if (hold && date >= today) return { text: holdLabel(hold), quiet: false };
  if (entries.length) return { text: 'All on plan', quiet: true };
  return { text: date > today ? 'Nothing planned' : 'Nothing logged', quiet: true };
}
