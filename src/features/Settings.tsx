import { useEffect, useState, type ChangeEvent } from 'react';
import { createBackup, eraseAll, parseBackup, restoreBackup, type Backup } from '../db/backup';
import { seedDemoData } from '../db/demo';
import { changeBudget, changeWeekStart, DEFAULT_WEEK_START, ensureWeek, setSetting } from '../db/repo';
import { addDays, toISODate, weekStartOf } from '../domain/dates';
import { DEFAULT_BUDGET, MAX_BUDGET, MIN_BUDGET } from '../domain/points';
import { useFeedback } from '../ui/Feedback';
import { dateWithYear } from '../ui/format';
import { useSettings, useToday } from '../ui/hooks';
import { Confirm, FormHead } from '../ui/parts';

const UNREADABLE = "This file isn't an Eat Right backup this version can read.";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function YourData({ today }: { today: string }) {
  const { toast } = useFeedback();
  const [pending, setPending] = useState<Backup | null>(null);
  const [problem, setProblem] = useState('');

  const exportFile = async () => {
    const now = new Date();
    download(`eat-right-backup-${toISODate(now)}.json`, JSON.stringify(await createBackup(now), null, 2));
  };
  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const backup = parseBackup(await file.text());
    // Lets the user pick the same file again.
    input.value = '';
    setPending(backup);
    setProblem(backup ? '' : UNREADABLE);
  };
  const restore = async (backup: Backup) => {
    setPending(null);
    try {
      await restoreBackup(backup);
    } catch {
      setProblem(UNREADABLE);
      return;
    }
    await ensureWeek(today);
    toast('Backup restored');
  };
  const erase = async () => {
    await eraseAll();
    await ensureWeek(today);
    toast('All data erased');
  };
  const exported = pending && new Date(pending.exportedAt);
  const from = exported && !Number.isNaN(exported.getTime()) ? ` with the backup from ${dateWithYear(toISODate(exported))}` : '';
  return (
    <section className="section">
      <h2>Your data</h2>
      <button className="btn secondary" onClick={() => void exportFile()}>Export backup</button>
      <label className="btn secondary file">Import backup<input type="file" accept="application/json,.json" onChange={(e) => void choose(e)} /></label>
      {pending && (
        <div className="confirm" role="group" aria-label="Import backup">
          <span>Replace all data on this device{from}?</span>
          <button className="link" onClick={() => void restore(pending)}>Yes</button>
          <button className="link" onClick={() => setPending(null)}>No</button>
        </div>
      )}
      <p role="alert" className="small">{problem}</p>
      <Confirm label="Erase all data" questions={['Erase all data?', 'You can only get it back from a backup. Erase it?']} onYes={() => void erase()} />
    </section>
  );
}

export function Settings() {
  const today = useToday();
  const settings = useSettings();
  const [persisted, setPersisted] = useState<boolean>();
  useEffect(() => void navigator.storage?.persisted?.().then(setPersisted), []);
  if (!settings) return null;

  const budget = settings.budget ?? DEFAULT_BUDGET;
  const startDay = settings.weekStartDay ?? DEFAULT_WEEK_START;
  const canShare = 'share' in navigator;
  const method = canShare ? settings.handoffMethod ?? 'share' : 'copy';
  return (
    <div className="screen settings">
      <FormHead title="Settings" back="Back" />
      <section className="section">
        <h2>Weekly points</h2>
        <div className="stepper">
          <button className="icon-btn" aria-label="One point fewer" disabled={budget <= MIN_BUDGET} onClick={() => void changeBudget(-1, today)}>−</button>
          <output className="level-points" aria-label="Weekly points">{budget}</output>
          <button className="icon-btn" aria-label="One point more" disabled={budget >= MAX_BUDGET} onClick={() => void changeBudget(1, today)}>+</button>
        </div>
        <p className="small">Applies from this week on. Earlier weeks keep the points they had.</p>
      </section>
      <section className="section">
        <h2>Week starts on</h2>
        <div className="switch">
          <button aria-pressed={startDay === 1} onClick={() => void changeWeekStart(1, today)}>Monday</button>
          <button aria-pressed={startDay === 0} onClick={() => void changeWeekStart(0, today)}>Sunday</button>
        </div>
        <p className="small">Past weeks regroup to match, so their totals may change. Your meals stay as they are.</p>
      </section>
      <section className="section">
        <h2>AI handoff</h2>
        <div className="switch">
          <button aria-pressed={method === 'share'} disabled={!canShare} onClick={() => void setSetting('handoffMethod', 'share')}>Share sheet</button>
          <button aria-pressed={method === 'copy'} onClick={() => void setSetting('handoffMethod', 'copy')}>Copy to clipboard</button>
        </div>
        <p className="small">{canShare ? 'How "Ask my AI" passes its text to your AI app.' : "This browser has no share sheet, so the app copies the text."}</p>
      </section>
      <YourData today={today} />
      <section className="section about small">
        <p>Your data stays on this device.</p>
        <p>{persisted
          ? 'Storage is protected: the browser keeps it when space runs low.'
          : 'Storage is not protected: the browser may clear it when space runs low. A backup keeps a copy.'}</p>
        <p>Version {__APP_VERSION__}</p>
        {import.meta.env.DEV && (
          <button className="link" onClick={() => {
            const thursday = addDays(weekStartOf(today, DEFAULT_WEEK_START), 3);
            void seedDemoData(thursday <= today ? thursday : addDays(thursday, -7)).then(() => ensureWeek(today));
          }}>Load demo data</button>
        )}
      </section>
    </div>
  );
}
