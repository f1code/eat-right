import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { saveHold } from '../db/repo';
import { weekDays, weekdayName, weekStartOf } from '../domain/dates';
import { MAX_HOLD, validHoldValues } from '../domain/points';
import { useGoBack, useToday, useWeek } from '../ui/hooks';
import { FormHead } from '../ui/parts';

export function HoldForm() {
  const [query] = useSearchParams();
  const today = useToday();
  const week = useWeek(today, today);
  const goBack = useGoBack();
  const [pickedDay, setPickedDay] = useState(query.get('date'));
  const [draft, setDraft] = useState<{ points?: number; label?: string }>({});
  const saving = useRef(false);
  if (!week) return null;

  const days = weekDays(weekStartOf(today)).filter((d) => d >= today);
  const date = days.find((d) => d === pickedDay) ?? days.find((d) => validHoldValues(week, d).length) ?? today;
  const holdOn = (d: string) => week.holds.find((h) => h.date === d);
  const valid = validHoldValues(week, date);
  const wanted = draft.points ?? holdOn(date)?.points ?? 0;
  const points = valid.findLast((v) => v <= wanted) ?? valid[0];
  const label = draft.label ?? holdOn(date)?.label ?? '';

  const pickDay = (d: string) => {
    // A day with a hold shows that hold; otherwise what the user entered stays.
    if (holdOn(d)) setDraft({});
    setPickedDay(d);
  };
  const save = async () => {
    if (points === undefined || saving.current) return;
    saving.current = true;
    try {
      await saveHold({ date, points, label: label.trim() });
      goBack();
    } catch (error) {
      saving.current = false;
      throw error;
    }
  };
  return (
    <form className="screen" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <FormHead title="Hold points" />
      <section className="section">
        <h2 className="field-label">Which day?</h2>
        <div className="slots">
          {days.map((d) => (
            <button type="button" key={d} className="slot" aria-pressed={d === date} aria-label={weekdayName(d)} onClick={() => pickDay(d)}>
              {d === today ? 'Today' : weekdayName(d).slice(0, 3)}
            </button>
          ))}
        </div>
      </section>
      <section className="section">
        <h2 className="field-label">How many points?</h2>
        <div className="numbers">
          {Array.from({ length: MAX_HOLD }, (_, i) => i + 1).map((n) => (
            <button type="button" key={n} className="slot" aria-pressed={n === points} disabled={!valid.includes(n)}
              onClick={() => setDraft({ ...draft, points: n })}>{n}</button>
          ))}
        </div>
        {!valid.length && <p className="small">No free points to hold this week.</p>}
      </section>
      <section className="section">
        <label htmlFor="hold-label" className="field-label">What for? Optional</label>
        <input id="hold-label" type="text" className="input" placeholder="Dinner out" maxLength={40} autoComplete="off"
          value={label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
      </section>
      <div className="form-foot"><button type="submit" className="btn primary" disabled={points === undefined}>Save</button></div>
    </form>
  );
}
