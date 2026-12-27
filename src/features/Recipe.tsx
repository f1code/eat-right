import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { db } from '../db/db';
import { saveRecipe } from '../db/repo';
import { pointsWord } from '../domain/points';
import { recipePrompt } from '../domain/prompts';
import { parseIngredients, splitByStock, withoutBasics } from '../domain/recipes';
import { capitalise, levelLabel, NAME_MAX, type Level, type Recipe as RecipeType } from '../domain/types';
import { useFeedback } from '../ui/Feedback';
import { useGoBack, usePantry, useRecipes } from '../ui/hooks';
import { Icon } from '../ui/Icon';
import { Confirm, FormHead, LevelPicker, Missing } from '../ui/parts';

export function Recipe() {
  const { id } = useParams();
  const recipes = useRecipes();
  const pantry = usePantry();
  const { handoff } = useFeedback();
  const goBack = useGoBack('/cook');
  if (!recipes || !pantry) return null;
  const recipe = recipes.find((r) => r.id === id);
  if (!recipe) return <Missing what="recipe" />;

  const inStock = pantry.filter((p) => p.inStock).map((p) => p.name);
  const { missing } = splitByStock(recipe, inStock);
  const { level } = recipe;
  return (
    <div className="screen">
      <FormHead title={recipe.name} above={`${levelLabel(level)} · ${level} ${pointsWord(level)}`} back="Back" />
      <section className="section">
        <h2>Ingredients</h2>
        <ul className="list">
          {withoutBasics(recipe.ingredients).map((name) => (
            <li key={name} className="row day">
              <span className="day-note">{capitalise(name)}</span>
              {missing.includes(name) ? <span className="small">Missing</span> : <span className="small have-all">In stock</span>}
            </li>
          ))}
        </ul>
      </section>
      {recipe.note && <section className="section"><h2>Note</h2><p className="recipe-note">{recipe.note}</p></section>}
      <section className="section">
        <button className="btn secondary" onClick={() => void handoff(recipePrompt(recipe, inStock), 'Copied. Paste it into your AI app.')}>
          <Icon name="share" size={18} />Ask my AI how to make it
        </button>
        {recipe.source === 'mine' && (
          <div className="own-actions">
            <Link to={`/recipe/${encodeURIComponent(recipe.id)}/edit`} className="link">Edit</Link>
            <Confirm label="Delete" questions={['Delete this recipe?']} onYes={() => void db.recipes.delete(recipe.id).then(goBack)} />
          </div>
        )}
      </section>
      <div className="form-foot">
        <Link to={`/log?${new URLSearchParams({ name: recipe.name, level: String(level) })}`} className="btn primary">Log this meal</Link>
      </div>
    </div>
  );
}

export function RecipeEdit() {
  const { id } = useParams();
  const recipes = useRecipes();
  if (!recipes) return null;
  const recipe = recipes.find((r) => r.id === id && r.source === 'mine');
  return recipe ? <RecipeForm recipe={recipe} /> : <Missing what="recipe" />;
}

export function RecipeForm({ recipe }: { recipe?: RecipeType }) {
  const [name, setName] = useState(recipe?.name ?? '');
  const [text, setText] = useState(recipe?.ingredients.join(', ') ?? '');
  const [level, setLevel] = useState<Level>(recipe?.level ?? 0);
  const [note, setNote] = useState(recipe?.note ?? '');
  const navigate = useNavigate();
  const goBack = useGoBack('/cook');
  const saving = useRef(false);
  const ingredients = withoutBasics(parseIngredients(text));
  const ready = name.trim() !== '' && ingredients.length > 0;

  const save = async () => {
    if (!ready || saving.current) return;
    saving.current = true;
    try {
      const id = await saveRecipe({ name: name.trim(), ingredients, level, note: note.trim() }, recipe?.id);
      if (recipe) goBack();
      else void navigate(`/recipe/${id}`, { replace: true });
    } catch (error) {
      saving.current = false;
      throw error;
    }
  };
  return (
    <form className="screen" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <FormHead title={recipe ? 'Edit recipe' : 'Add your own'} />
      <section className="section">
        <label htmlFor="recipe-name" className="field-label">Name</label>
        <input id="recipe-name" className="input" placeholder="Spinach omelette" maxLength={NAME_MAX} autoComplete="off"
          value={name} onChange={(e) => setName(e.target.value)} />
      </section>
      <section className="section">
        <label htmlFor="ingredients" className="field-label">Ingredients, separated by commas</label>
        <input id="ingredients" className="input" placeholder="Eggs, spinach, feta" autoComplete="off" autoCapitalize="none"
          aria-describedby="basics" value={text} onChange={(e) => setText(e.target.value)} />
        {ingredients.length > 0 && <ul className="chips" aria-label="Ingredients">{ingredients.map((i) => <li key={i} className="chip">{capitalise(i)}</li>)}</ul>}
        <p id="basics" className="small">Leave out oil, salt, pepper and water: the app assumes you have them.</p>
      </section>
      <section className="section">
        <h2 className="field-label">How is it?</h2>
        <LevelPicker value={level} onChange={setLevel} />
      </section>
      <section className="section">
        <label htmlFor="note" className="field-label">Note. Optional</label>
        <input id="note" className="input" maxLength={200} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} />
      </section>
      <div className="form-foot"><button type="submit" className="btn primary" disabled={!ready}>Save</button></div>
    </form>
  );
}
