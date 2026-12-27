import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { db } from '../db/db';
import { addEntry, setSetting } from '../db/repo';
import { weekdayName } from '../domain/dates';
import { backupDue } from '../domain/meals';
import { DEFAULT_BUDGET, holdRemaining, pointsWord, summarySentence } from '../domain/points';
import { useFeedback } from '../ui/Feedback';
import { useSettings, useToday, useWeek, type WeekView } from '../ui/hooks';
import { Icon } from '../ui/Icon';
import { Note, PipBar } from '../ui/parts';
import { TabBar } from '../ui/TabBar';
import { DayList } from './DayList';

function PointsCard({ week }: { week: WeekView }) {
  const { free, budget, spent, held } = week;
  const active = week.holds.filter((h) => holdRemaining(h, week.entries, week.today) > 0);
  const over = free < 0;
  return (
    <section className="card points-card">
      <div className="big">
        <div className={over ? 'big-number over' : 'big-number'}>{Math.abs(free)}</div>
        <div>
          <div className="big-label">{pointsWord(Math.abs(free))} {over ? 'over' : 'left'}</div>
          <div className="small">of {budget} this week</div>
        </div>
      </div>
      <PipBar week={week} />
      <div className="legend small">
        <span><i className="pip spent" />{spent} spent</span>
        {!over && <span><i className="pip free" />{free} free</span>}
        {held > 0 && <span><i className="pip held" />{held} held{active.length === 1 && ` for ${weekdayName(active[0]!.date)}`}</span>}
      </div>
      <p className="summary">{summarySentence(free, weekdayName(week.weekStart))}</p>
    </section>
  );
}

export function Today() {
  const today = useToday();
  const week = useWeek(today, today);
  const settings = useSettings();
  const entryCount = useLiveQuery(() => db.entries.count());
  const { toast } = useFeedback();
  if (!week || !settings || entryCount === undefined) return null;

  const quickAdd = async () => {
    const id = await addEntry({ date: today, slot: 'snack', level: 1, name: '' });
    toast('Added +1', () => void db.entries.delete(id));
  };

  return (
    <div className="screen">
      <header className="head">
        <div>
          <div className="small">{weekdayName(today)}</div>
          <h1>This week</h1>
        </div>
        <Link to="/settings" aria-label="Settings" className="icon-btn"><Icon name="settings" /></Link>
      </header>
      {!settings.introDismissed && (
        <Note onDismiss={() => void setSetting('introDismissed', true)}>
          You have {settings.budget ?? DEFAULT_BUDGET} points a week for extras and treats. You can change that in Settings.
        </Note>
      )}
      {backupDue(entryCount, Date.now(), settings.lastExportAt, settings.backupNoteDismissedAt) && (
        <Note onDismiss={() => void setSetting('backupNoteDismissedAt', Date.now())}>
          No backup in 30 days. You can export one in Settings.
        </Note>
      )}
      <PointsCard week={week} />
      <section className="section today-list">
        <h2>Today</h2>
        <DayList date={today} entries={week.entries.filter((e) => e.date === today)} />
      </section>
      <div className="actions">
        <Link to="/log" className="btn primary">Log a meal</Link>
        <button className="btn outline" onClick={() => void quickAdd()}>Quick +1</button>
      </div>
      <TabBar />
    </div>
  );
}
