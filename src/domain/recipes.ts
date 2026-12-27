import type { Recipe } from './types';

const BASICS = ['oil', 'salt', 'pepper', 'water'];

export const normaliseIngredient = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export const parseIngredients = (text: string) =>
  [...new Set(text.split(',').map(normaliseIngredient))].filter(Boolean);

export const withoutBasics = (ingredients: string[]) => ingredients.filter((i) => !BASICS.includes(i));

export function splitByStock(recipe: Recipe, inStock: Iterable<string>) {
  const stock = new Set(inStock);
  const listed = withoutBasics(recipe.ingredients);
  return { have: listed.filter((i) => stock.has(i)), missing: listed.filter((i) => !stock.has(i)) };
}

export type CookMode = 'on-plan' | 'worth-it';
export interface RecipeMatch { recipe: Recipe; have: string[]; missing: string[] }

const MAX_RESULTS = 20;

export function matchRecipes(recipes: Recipe[], inStock: string[], mode: CookMode): RecipeMatch[] {
  return recipes
    .filter((r) => (mode === 'on-plan' ? r.level === 0 : r.level > 0))
    .map((recipe) => ({ recipe, ...splitByStock(recipe, inStock) }))
    .filter((m) => m.have.length >= 2 && m.missing.length <= 2)
    .sort((a, b) =>
      a.missing.length - b.missing.length ||
      Number(b.recipe.source === 'mine') - Number(a.recipe.source === 'mine') ||
      a.recipe.name.localeCompare(b.recipe.name))
    .slice(0, MAX_RESULTS);
}
