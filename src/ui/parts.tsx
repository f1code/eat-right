import { useState, type ReactNode } from 'react';
import { pips, type WeekPoints } from '../domain/points';
import { LEVELS, type Level } from '../domain/types';
import { useGoBack } from './hooks';

export const PointsPill = ({ points }: { points: number }) => <span className="pill">+{points}</span>;
export const LevelBadge = ({ level }: { level: Level }) =>
  level === 0 ? <span className="on-plan">On plan</span> : <PointsPill points={level} />;

export function PipBar({ week }: { week: WeekPoints }) {
  const { budget, spent, free, held } = week;
  const label = free < 0 ? `${spent} points spent, over by ${-free}` : `${spent} points spent, ${free} free, ${held} held`;
  return (
    <div role="img" aria-label={label} className="pips" style={{ gap: budget > 20 ? 2 : 4 }}>
      {pips(week).map((kind, i) => <div key={i} className={`pip ${kind}`} />)}
    </div>
  );
}

export const LevelPicker = ({ value, onChange }: { value: Level; onChange: (level: Level) => void }) =>
  LEVELS.map(({ level, label, description }) => (
    <button type="button" key={level} className="level" aria-pressed={value === level} onClick={() => onChange(level)}>
      <span><span className="level-name">{label}</span><span className="small">{description}</span></span>
      <span className={level ? 'level-points cost' : 'level-points'}>{level ? `+${level}` : 0}</span>
    </button>
  ));

export function FormHead({ title, above, back = 'Cancel' }: { title: string; above?: string; back?: 'Cancel' | 'Back' }) {
  const goBack = useGoBack();
  return (
    <header className="form-head">
      <div>
        {above && <div className="small">{above}</div>}
        <h1>{title}</h1>
      </div>
      <button type="button" className="link" onClick={goBack}>{back}</button>
    </header>
  );
}

/** A button that asks each question in turn, in place, before it acts. */
export function Confirm({ label, questions, onYes, className = 'link' }:
  { label: string; questions: string[]; onYes: () => void; className?: string }) {
  const [step, setStep] = useState<number>();
  // 0 means the user said No: focus returns here. Undefined on first render, which must not take focus.
  if (!step) return <button type="button" className={className} autoFocus={step === 0} onClick={() => setStep(1)}>{label}</button>;
  return (
    <div className="confirm" role="group" aria-label={label}>
      <span>{questions[step - 1]}</span>
      <button type="button" className="link" onClick={() => {
        if (step < questions.length) return setStep(step + 1);
        setStep(0);
        onYes();
      }}>Yes</button>
      <button type="button" className="link" autoFocus key={step} onClick={() => setStep(0)}>No</button>
    </div>
  );
}

export const Note = ({ children, onDismiss }: { children: ReactNode; onDismiss: () => void }) => (
  <div className="note">
    <p>{children}</p>
    <button className="link" onClick={onDismiss}>Dismiss</button>
  </div>
);

export const Missing = ({ what }: { what: string }) => (
  <div className="screen">
    <FormHead title="Not found" back="Back" />
    <p className="section">This {what} isn't here any more.</p>
  </div>
);
