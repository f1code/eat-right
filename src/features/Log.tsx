import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { db } from '../db/db';
import { addEntry } from '../db/repo';
import { dayMonth, isISODate, weekdayName, weekStartOf } from '../domain/dates';
import { defaultSlot, recentMeals } from '../domain/meals';
import { weekPoints } from '../domain/points';
import { ratePrompt } from '../domain/prompts';
import { capitalise, LEVELS, NAME_MAX, SLOTS, type Entry } from '../domain/types';
import { useFeedback } from '../ui/Feedback';
import { useGoBack, useToday, useWeek } from '../ui/hooks';
import { Icon } from '../ui/Icon';
import { Confirm, FormHead, LevelPicker, Missing } from '../ui/parts';

export function Log() {
  const { id } = useParams();
  const [query] = useSearchParams();
  const today = useToday();
  const entry = useLiveQuery(async () => (id ? (await db.entries.get(id)) ?? null : null), [id]);

  if (id) {
    if (entry === undefined) return null;
    return entry ? <LogForm key={id} id={id} initial={entry} today={today} /> : <Missing what="meal" />;
  }
  const date = query.get('date');
  return (
    <LogForm today={today} initial={{
      date: isISODate(date) && date <= today ? date : today,
      slot: SLOTS.find((s) => s === query.get('slot')) ?? defaultSlot(new Date()),
      level: LEVELS.find((l) => String(l.level) === query.get('level'))?.level ?? 0,
      name: (query.get('name') ?? '').slice(0, NAME_MAX),
    }} />
  );
}

function LogForm({ id, initial, today }: { id?: string; initial: Omit<Entry, 'id' | 'createdAt'>; today: string }) {
  const [slot, setSlot] = useState(initial.slot);
  const [level, setLevel] = useState(initial.level);
  const [name, setName] = useState(initial.name);
  // Fixed when the form opens: a meal logged across midnight belongs to the day it started.
  const [date] = useState(initial.date);
  const week = useWeek(date, today);
  const recent = useLiveQuery(async () => recentMeals(await db.entries.toArray(), today), [today]);
  const goBack = useGoBack();
  const { handoff } = useFeedback();
  const saving = useRef(false);

  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      const meal = { slot, level, name: name.trim() };
      await (id ? db.entries.update(id, meal) : addEntry({ ...meal, date }));
      goBack();
    } catch (error) {
      saving.current = false;
      throw error;
    }
  };

  let outcome = '\u00a0';
  if (week) {
    const { free, budget } = weekPoints({ ...week, entries: [...week.entries.filter((e) => e.id !== id), { date, level }] });
    const which = weekStartOf(date) < weekStartOf(today) ? 'that week' : 'the week';
    outcome = free < 0 ? `Puts you ${-free} over for ${which}` : `Leaves you ${free} of ${budget} points for ${which}`;
  }

  return (
    <form className="screen log" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <FormHead title={id ? 'Edit meal' : 'Log a meal'} above={date === today ? undefined : `${weekdayName(date)} ${dayMonth(date)}`} />
      <section className="section log-slots">
        <h2 className="field-label">Which meal?</h2>
        <div className="slots">
          {SLOTS.map((s) => (
            <button type="button" key={s} className="slot" aria-pressed={s === slot} onClick={() => setSlot(s)}>{capitalise(s)}</button>
          ))}
        </div>
      </section>
      <section className="section log-levels">
        <h2 className="field-label">How was it?</h2>
        <LevelPicker value={level} onChange={setLevel} />
        <button type="button" className="link with-icon"
          onClick={() => void handoff(ratePrompt(slot, name.trim()), 'Copied. Paste it into your AI app and add a photo.')}>
          <Icon name="share" size={18} />Not sure? Ask my AI
        </button>
      </section>
      <section className="section">
        <label htmlFor="what" className="field-label">What was it? Optional</label>
        <input id="what" type="text" className="input" placeholder="Pizza night" maxLength={NAME_MAX} autoComplete="off"
          value={name} onChange={(e) => setName(e.target.value)} />
        {!!recent?.length && (
          <div className="recent">
            {recent.map((m) => (
              <button type="button" key={m.name} className="chip" onClick={() => { setName(m.name); setLevel(m.level); }}>{m.name}</button>
            ))}
          </div>
        )}
        {id && <Confirm label="Delete" questions={['Delete this meal?']} onYes={() => void db.entries.delete(id).then(goBack)} />}
      </section>
      <div className="form-foot">
        <p>{outcome}</p>
        <button type="submit" className="btn primary">Save</button>
      </div>
    </form>
  );
}
