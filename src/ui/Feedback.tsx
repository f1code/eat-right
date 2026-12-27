import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { getSettings } from '../db/repo';
import { useSettings } from './hooks';

interface Toast { text: string; undo?: () => void }
interface Feedback {
  toast: (text: string, undo?: () => void) => void;
  handoff: (prompt: string, copiedText: string) => Promise<void>;
}

const Context = createContext<Feedback | null>(null);
export const useFeedback = () => useContext(Context)!;

const TOAST_MS = 4000;

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(area);
    area.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const settings = useSettings();
  const [current, setCurrent] = useState<Toast | null>(null);
  const [manualPrompt, setManualPrompt] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const dismiss = () => {
    clearTimeout(timer.current);
    setCurrent(null);
  };
  const toast: Feedback['toast'] = (text, undo) => {
    clearTimeout(timer.current);
    setCurrent({ text, undo });
    timer.current = setTimeout(() => setCurrent(null), TOAST_MS);
  };
  const handoff: Feedback['handoff'] = async (prompt, copiedText) => {
    // Log can be tapped before the live query has delivered the settings.
    const { handoffMethod } = settings ?? (await getSettings());
    if (handoffMethod !== 'copy' && 'share' in navigator) {
      try {
        await navigator.share({ text: prompt });
        return;
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
      }
    }
    if (await copy(prompt)) toast(copiedText);
    else setManualPrompt(prompt);
  };

  useEffect(() => {
    const onFailure = () => toast("Something went wrong. Your last change may not be saved.");
    window.addEventListener('unhandledrejection', onFailure);
    return () => window.removeEventListener('unhandledrejection', onFailure);
  }, []);

  return (
    <Context value={{ toast, handoff }}>
      {children}
      <div role="status" className="toasts">
        {current && (
          <div className="toast">
            {current.text}
            {current.undo && <button onClick={() => { current.undo!(); dismiss(); }}>Undo</button>}
          </div>
        )}
      </div>
      {manualPrompt !== null && (
        <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} onClose={() => setManualPrompt(null)} aria-labelledby="manual-title">
          <h2 id="manual-title">Copy this into your AI app</h2>
          <textarea readOnly rows={12} value={manualPrompt} aria-label="Prompt" onFocus={(e) => e.target.select()} />
          <button className="btn secondary" onClick={() => setManualPrompt(null)}>Done</button>
        </dialog>
      )}
    </Context>
  );
}
