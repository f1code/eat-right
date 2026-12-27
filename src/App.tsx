import { useEffect } from 'react';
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

function useScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    // The browser restores the position itself when going back.
    if (type !== 'POP') window.scrollTo(0, 0);
  }, [pathname, type]);
}

export function App() {
  const today = useToday();
  useEffect(() => void ensureWeek(today), [today]);
  useScrollToTop();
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
