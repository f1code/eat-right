import { Link, useParams } from 'react-router';
import { addDays, dayMonth, isISODate, weekDays, weekdayName, weekStartOf } from '../domain/dates';
import { holdRemaining, pointsOn, validHoldValues } from '../domain/points';
import { dayNote } from '../domain/week';
import { useToday, useWeek, type WeekView } from '../ui/hooks';
import { Icon } from '../ui/Icon';
import { PipBar, PointsPill } from '../ui/parts';
import { TabBar } from '../ui/TabBar';

function DayRow({ date, week }: { date: string; week: WeekView }) {
  const { today } = week;
  const entries = week.entries.filter((e) => e.date === date);
  const hold = week.holds.find((h) => h.date === date);
  const note = dayNote({ date, today, entries, hold });
  const points = pointsOn(entries, date);
  const remaining = hold ? holdRemaining(hold, week.entries, today) : 0;
  return (
    <Link to={`/day/${date}`} className="row day">
      <span className={date === today ? 'weekday now' : 'weekday'}>{weekdayName(date).slice(0, 3)}</span>
      <span className={note.quiet ? 'day-note quiet' : 'day-note'}>{note.text}{date === today && <> <span className="quiet">· today</span></>}</span>
      {points > 0 ? <PointsPill points={points} /> : entries.length > 0 && <span className="zero">0</span>}
      {remaining > 0 && <span className="held-badge">{remaining} held</span>}
    </Link>
  );
}

function WeekBody({ week, isCurrent }: { week: WeekView; isCurrent: boolean }) {
  const canHold = weekDays(week.weekStart).some((d) => validHoldValues(week, d).length > 0);
  return (
    <>
      <section className="card week-card">
        <div className="week-sum">
          <span>{week.spent} of {week.budget} points spent</span>
          <span className="small">{week.free < 0 ? `${-week.free} over` : `${week.free} free, ${week.held} held`}</span>
        </div>
        <PipBar week={week} />
      </section>
      <section className="list week-list">
        {weekDays(week.weekStart).map((date) => <DayRow key={date} date={date} week={week} />)}
      </section>
      <div className="week-foot">
        {isCurrent && (canHold
          ? <Link to="/hold" className="btn secondary">Hold points for a plan</Link>
          : <><button className="btn secondary" disabled>Hold points for a plan</button><p className="small">No free points to hold this week.</p></>)}
        <p className="small">Go over? The week still resets on Monday. Nothing carries over.</p>
      </div>
    </>
  );
}

export function Week() {
  const today = useToday();
  const param = useParams().weekStart;
  const current = weekStartOf(today);
  const weekStart = isISODate(param) && param < current ? weekStartOf(param) : current;
  const week = useWeek(weekStart, today);
  const isCurrent = weekStart === current;
  const next = addDays(weekStart, 7);
  return (
    <div className="screen">
      <header className="head">
        <div>
          {isCurrent && <div className="small">Resets Monday</div>}
          <h1>{isCurrent ? 'Your week' : `Week of ${dayMonth(weekStart)}`}</h1>
        </div>
        <div className="arrows">
          <Link to={`/week/${addDays(weekStart, -7)}`} replace className="icon-btn" aria-label="Previous week"><Icon name="prev" /></Link>
          {isCurrent
            ? <button className="icon-btn" aria-label="Next week" disabled><Icon name="next" /></button>
            : <Link to={next === current ? '/week' : `/week/${next}`} replace className="icon-btn" aria-label="Next week"><Icon name="next" /></Link>}
        </div>
      </header>
      {week && <WeekBody week={week} isCurrent={isCurrent} />}
      <TabBar />
    </div>
  );
}
