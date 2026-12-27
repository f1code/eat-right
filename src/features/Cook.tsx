import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { db } from '../db/db';
import { addToPantry } from '../db/repo';
import { pointsWord } from '../domain/points';
import { cookPrompt } from '../domain/prompts';
import { matchRecipes, parseIngredients, type CookMode, type RecipeMatch } from '../domain/recipes';
import { capitalise, type PantryItem } from '../domain/types';
import { useFeedback } from '../ui/Feedback';
import { usePantry, useRecipes, useToday, useWeek } from '../ui/hooks';
import { Icon } from '../ui/Icon';
import { LevelBadge } from '../ui/parts';
import { TabBar } from '../ui/TabBar';

function Pantry({ pantry, vocabulary }: { pantry: PantryItem[]; vocabulary: string[] }) {
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const removing = editing && pantry.length > 0;

  const add = async () => {
    const names = parseIngredients(text);
    setText('');
    input.current?.focus();
    await addToPantry(names);
  };
  return (
    <section className="section kitchen">
      <div className="kitchen-head">
        <h2 className="field-label">In your kitchen</h2>
        {pantry.length > 0 && <button className="link" aria-pressed={removing} onClick={() => setEditing(!removing)}>{removing ? 'Done' : 'Edit'}</button>}
      </div>
      <div className="chips">
        {pantry.map(({ name, inStock }) => removing
          ? <button key={name} className="chip stock" aria-label={`Remove ${name}`} onClick={() => void db.pantry.delete(name)}>{capitalise(name)}<Icon name="close" size={14} /></button>
          : <button key={name} className="chip stock" aria-pressed={inStock} onClick={() => void db.pantry.update(name, { inStock: !inStock })}>{capitalise(name)}</button>)}
        {!adding && <button className="chip add" onClick={() => setAdding(true)}>+ Add</button>}
      </div>
      {adding && (
        <form className="add-form" onSubmit={(e) => { e.preventDefault(); void add(); }}>
          <input ref={input} className="input" aria-label="Ingredient" list="vocabulary" placeholder="Mushrooms" maxLength={200}
            autoComplete="off" autoCapitalize="none" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
          <datalist id="vocabulary">{vocabulary.map((v) => <option key={v} value={capitalise(v)} />)}</datalist>
          <button type="submit" className="link" disabled={!text.trim()}>Add</button>
          <button type="button" className="link" onClick={() => { setAdding(false); setText(''); }}>Close</button>
        </form>
      )}
    </section>
  );
}

function ResultCard({ match: { recipe, have, missing } }: { match: RecipeMatch }) {
  return (
    <Link to={`/recipe/${encodeURIComponent(recipe.id)}`} className="result">
      <div>
        <h3>{recipe.name}</h3>
        {missing.length === 0
          ? <div className="have-all">You have all {have.length} ingredients</div>
          : <div className="have">You have {have.length} of {have.length + missing.length} <span className="quiet">· missing {missing.join(', ')}</span></div>}
        <div className="tiny">{recipe.source === 'mine' ? 'One of your meals' : 'Recipe'}</div>
      </div>
      <LevelBadge level={recipe.level} />
    </Link>
  );
}

const TABS: [CookMode, string][] = [['on-plan', 'On plan'], ['worth-it', 'Worth the points']];

export function Cook() {
  const today = useToday();
  const week = useWeek(today, today);
  const pantry = usePantry();
  const recipes = useRecipes();
  const { handoff } = useFeedback();
  // In the URL, so Back from a recipe returns to the same tab.
  const [query, setQuery] = useSearchParams();
  const mode: CookMode = query.get('show') === 'worth-it' ? 'worth-it' : 'on-plan';
  if (!week || !pantry || !recipes) return null;

  const inStock = pantry.filter((p) => p.inStock).map((p) => p.name);
  const known = new Set(pantry.map((p) => p.name));
  const vocabulary = [...new Set(recipes.flatMap((r) => r.ingredients))].filter((i) => !known.has(i)).sort();
  const results = matchRecipes(recipes, inStock, mode);
  const { free } = week;
  return (
    <div className="screen">
      <header className="head">
        <div>
          <div className="small">{free < 0 ? `${-free} over this week` : `${free} ${pointsWord(free)} left this week`}</div>
          <h1>What can I cook?</h1>
        </div>
      </header>
      <Pantry pantry={pantry} vocabulary={vocabulary} />
      <div className="switch">
        {TABS.map(([value, label]) => (
          <button key={value} aria-pressed={mode === value} onClick={() => setQuery(value === 'on-plan' ? {} : { show: value }, { replace: true })}>{label}</button>
        ))}
      </div>
      <section className="results">
        {results.map((m) => <ResultCard key={m.recipe.id} match={m} />)}
        {!results.length && (
          <p className="empty-state">{pantry.length ? 'Nothing matches yet. Add more ingredients, or ask your AI.' : "Add what's in your kitchen to get ideas."}</p>
        )}
        <button className="btn secondary ask" onClick={() => void handoff(cookPrompt(inStock, mode, free), 'Copied with your kitchen list and points left. Paste it into your AI app.')}>
          <Icon name="share" size={18} />Ask my AI for more ideas
        </button>
        <Link to="/recipe/new" className="link centre">Add your own</Link>
      </section>
      <TabBar />
    </div>
  );
}
