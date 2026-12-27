import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { saveHold } from '../db/repo';
import { weekDays, weekdayName, weekStartOf } from '../domain/dates';
import { MAX_HOLD, validHoldValues } from '../domain/points';
import { useGoBack, useToday, useWeek, type WeekView } from '../ui/hooks';
import { FormHead } from '../ui/parts';

export function HoldForm() {
  const [query] = useSearchParams();
  const today = useToday();
  const week = useWeek(today, today);
  const [picked, setPicked] = useState(query.get('date'));
  const days = weekDays(weekStartOf(today)).filter((d) => d >= today);
  if (!week) return null;
  const date = days.find((d) => d === picked) ?? days.find((d) => validHoldValues(week, d).length) ?? today;
  return (
    <div className="screen">
      <FormHead title="Hold points" />
      <section className="section">
        <h2 className="field-label">Which day?</h2>
        <div className="slots">
          {days.map((d) => (
            <button key={d} className="slot" aria-pressed={d === date} aria-label={weekdayName(d)} onClick={() => setPicked(d)}>
              {d === today ? 'Today' : weekdayName(d).slice(0, 3)}
            </button>
          ))}
        </div>
      </section>
      <HoldFields key={date} date={date} week={week} />
    </div>
  );
}

function HoldFields({ date, week }: { date: string; week: WeekView }) {
  const existing = week.holds.find((h) => h.date === date);
  const valid = validHoldValues(week, date);
  const [picked, setPicked] = useState(existing?.points);
  const [label, setLabel] = useState(existing?.label ?? '');
  const goBack = useGoBack();
  const points = valid.find((v) => v === picked) ?? valid[0];

  const save = async () => {
    if (points === undefined) return;
    await saveHold({ date, points, label: label.trim() });
    goBack();
  };
  return (
    <form className="form-rest" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <section className="section">
        <h2 className="field-label">How many points?</h2>
        <div className="numbers">
          {Array.from({ length: MAX_HOLD }, (_, i) => i + 1).map((n) => (
            <button type="button" key={n} className="slot" aria-pressed={n === points} disabled={!valid.includes(n)} onClick={() => setPicked(n)}>{n}</button>
          ))}
        </div>
        {!valid.length && <p className="small">No free points to hold this week.</p>}
      </section>
      <section className="section">
        <label htmlFor="hold-label" className="field-label">What for? Optional</label>
        <input id="hold-label" type="text" className="input" placeholder="Dinner out" maxLength={40} autoComplete="off"
          value={label} onChange={(e) => setLabel(e.target.value)} />
      </section>
      <div className="form-foot"><button type="submit" className="btn primary" disabled={points === undefined}>Save</button></div>
    </form>
  );
}
