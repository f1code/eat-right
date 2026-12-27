import { Link } from 'react-router';
import { capitalise, SLOTS, type Entry } from '../domain/types';
import { entryName } from '../domain/week';
import { LevelBadge } from '../ui/parts';

export const logLink = (date: string, slot?: string) => `/log?${new URLSearchParams({ date, ...(slot && { slot }) })}`;

export function DayList({ date, entries }: { date: string; entries: Entry[] }) {
  const open = SLOTS.filter((slot) => slot !== 'snack' && !entries.some((e) => e.slot === slot));
  if (!entries.length && !open.length) return null;
  return (
    <div className="list">
      {entries.map((e) => (
        <Link key={e.id} to={`/log/${e.id}`} className="row meal">
          <span className="row-text"><span className="tiny">{capitalise(e.slot)}</span><span className="row-name">{entryName(e)}</span></span>
          <LevelBadge level={e.level} />
        </Link>
      ))}
      {open.map((slot) => (
        <div key={slot} className="row meal">
          <span className="row-text"><span className="tiny">{capitalise(slot)}</span><span className="row-name empty">Not logged yet</span></span>
          <Link to={logLink(date, slot)} className="link" aria-label={`Log it: ${slot}`}>Log it</Link>
        </div>
      ))}
    </div>
  );
}
