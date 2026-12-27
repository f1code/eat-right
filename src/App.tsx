import { useEffect, useLayoutEffect, useRef } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router';
import { ensureWeek } from './db/repo';
import { Cook } from './features/Cook';
import { Day } from './features/Day';
import { HoldForm } from './features/HoldForm';
import { Log } from './features/Log';
import { Recipe, RecipeEdit, RecipeForm } from './features/Recipe';
import { Settings } from './features/Settings';
import { Today } from './features/Today';
import { Week } from './features/Week';
import { FeedbackProvider } from './ui/Feedback';
import { useToday } from './ui/hooks';

const scrollPositions = new Map<string, number>();
const MAX_FRAMES = 60;

function useScrollPosition() {
  const { key, pathname } = useLocation();
  const type = useNavigationType();
  const lastPath = useRef('');
  useLayoutEffect(() => {
    // Pages opened by URL all have the key 'default', so the path is part of the id.
    const id = key + pathname;
    const target = type === 'POP' ? scrollPositions.get(id) ?? 0 : pathname === lastPath.current ? window.scrollY : 0;
    lastPath.current = pathname;
    let frame = 0;
    let left = MAX_FRAMES;
    // Going back, the page is too short to scroll until its data has loaded.
    const restore = () => {
      window.scrollTo(0, target);
      if (window.scrollY < target - 1 && left-- > 0) frame = requestAnimationFrame(restore);
    };
    restore();
    const remember = () => scrollPositions.set(id, window.scrollY);
    window.addEventListener('scroll', remember);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', remember);
    };
  }, [key, pathname, type]);
}

export function App() {
  const today = useToday();
  useEffect(() => void ensureWeek(today), [today]);
  useScrollPosition();
  return (
    <FeedbackProvider>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/day/:date" element={<Day />} />
        <Route path="/log" element={<Log />} />
        <Route path="/log/:id" element={<Log />} />
        <Route path="/week" element={<Week />} />
        <Route path="/week/:weekStart" element={<Week />} />
        <Route path="/hold" element={<HoldForm />} />
        <Route path="/cook" element={<Cook />} />
        <Route path="/recipe/new" element={<RecipeForm />} />
        <Route path="/recipe/:id" element={<Recipe />} />
        <Route path="/recipe/:id/edit" element={<RecipeEdit />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </FeedbackProvider>
  );
}
