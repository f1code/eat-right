import { Link, Navigate, useParams } from 'react-router';
import { db } from '../db/db';
import { saveHold } from '../db/repo';
import { dayMonth, isISODate, weekdayName, weekStartOf } from '../domain/dates';
import { holdRemaining, pointsWord, validHoldValues } from '../domain/points';
import { holdLabel } from '../domain/week';
import { useFeedback } from '../ui/Feedback';
import { useToday, useWeek, type WeekView } from '../ui/hooks';
import { FormHead } from '../ui/parts';
import { DayList, logLink } from './DayList';

function DayHold({ date, week }: { date: string; week: WeekView }) {
  const { toast } = useFeedback();
  const hold = week.holds.find((h) => h.date === date);
  if (!hold) {
    return validHoldValues(week, date).length
      ? <Link to={`/hold?date=${date}`} className="btn secondary">Hold points</Link>
      : <><button className="btn secondary" disabled>Hold points</button><p className="small">No free points to hold this week.</p></>;
  }
  const remaining = holdRemaining(hold, week.entries, week.today);
  const remove = async () => {
    await db.holds.delete(hold.id);
    toast('Hold removed', () => void saveHold(hold));
  };
  return (
    <div className="list">
      <div className="row meal">
        <span className="row-text">
          <span className="tiny">{hold.points} {pointsWord(hold.points)} held{remaining < hold.points && `, ${remaining} still to use`}</span>
          <span className="row-name">{holdLabel(hold)}</span>
        </span>
        <span className="row-actions">
          <Link to={`/hold?date=${date}`} className="link" aria-label="Edit hold">Edit</Link>
          <button className="link" aria-label="Remove hold" onClick={() => void remove()}>Remove</button>
        </span>
      </div>
    </div>
  );
}

export function Day() {
  const { date } = useParams();
  return isISODate(date) ? <DayView date={date} /> : <Navigate to="/" replace />;
}

function DayView({ date }: { date: string }) {
  const today = useToday();
  const week = useWeek(date, today);
  if (!week) return null;
  const future = date > today;
  const canHold = date >= today && weekStartOf(date) === weekStartOf(today);
  return (
    <div className="screen">
      <FormHead title={weekdayName(date)} above={dayMonth(date) + (date === today ? ' · today' : '')} back="Back" />
      {!future && (
        <section className="section">
          <h2>Meals</h2>
          <DayList date={date} today={today} entries={week.entries.filter((e) => e.date === date)} />
        </section>
      )}
      {canHold && <section className="section"><h2>Held for a plan</h2><DayHold date={date} week={week} /></section>}
      {future && <p className="section small">You can log meals here once the day comes.</p>}
      {!future && <div className="form-foot"><Link to={logLink(date, today)} className="btn primary">Log a meal</Link></div>}
    </div>
  );
}
