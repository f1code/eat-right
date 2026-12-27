import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { starterRecipes } from '../data/starterRecipes';
import { cookPrompt, ratePrompt, recipePrompt } from './prompts';
import { matchRecipes, parseIngredients, splitByStock, withoutBasics } from './recipes';
import type { Entry, Level, Recipe } from './types';
import { dayNote } from './week';

const demoPantry = ['eggs', 'spinach', 'rice', 'chicken', 'tomatoes', 'feta'];
const recipe = (name: string, ingredients: string[], level: Level = 0, source: Recipe['source'] = 'starter'): Recipe =>
  ({ id: name, name, ingredients, level, note: '', source });
const omelette = recipe('Spinach and feta omelette', ['eggs', 'spinach', 'feta'], 0, 'mine');
const riceBowl = starterRecipes.find((r) => r.id === 'starter:chicken-rice-bowl')!;

describe('matching', () => {
  it('orders the demo pantry results', () => {
    const results = matchRecipes([...starterRecipes, omelette], demoPantry, 'on-plan');
    expect(results.slice(0, 3).map((m) => [m.recipe.name, m.have.length, m.missing])).toEqual([
      ['Spinach and feta omelette', 3, []],
      ['Chicken rice bowl', 4, ['lime']],
      ['Tomato egg fried rice', 3, ['spring onion']],
    ]);
  });

  it('needs two in stock and at most two missing', () => {
    const names = (r: Recipe[]) => matchRecipes(r, ['a', 'b'], 'on-plan').map((m) => m.recipe.name);
    expect(names([
      recipe('one of one', ['a']), recipe('two of four', ['a', 'b', 'c', 'd']),
      recipe('two of five', ['a', 'b', 'c', 'd', 'e']), recipe('one of three', ['a', 'c', 'd']),
    ])).toEqual(['two of four']);
  });

  it('sorts by missing, then mine, then name, and stops at 20', () => {
    const results = matchRecipes([
      recipe('B', ['a', 'b']), recipe('A', ['a', 'b']), recipe('Z', ['a', 'b'], 0, 'mine'), recipe('0', ['a', 'b', 'c'], 0, 'mine'),
    ], ['a', 'b'], 'on-plan');
    expect(results.map((m) => m.recipe.name)).toEqual(['Z', 'A', 'B', '0']);
    expect(matchRecipes(Array.from({ length: 25 }, (_, i) => recipe(`${i}`, ['a', 'b'])), ['a', 'b'], 'on-plan')).toHaveLength(20);
  });

  it('splits the two modes by level', () => {
    const all = [0, 1, 2, 3].map((l) => recipe(`${l}`, ['a', 'b'], l as Level));
    expect(matchRecipes(all, ['a', 'b'], 'on-plan').map((m) => m.recipe.level)).toEqual([0]);
    expect(matchRecipes(all, ['a', 'b'], 'worth-it').map((m) => m.recipe.level)).toEqual([1, 2, 3]);
  });

  it('treats basics as always available', () => {
    expect(splitByStock(recipe('x', ['eggs', 'salt', 'oil', 'pepper', 'water']), ['eggs'])).toEqual({ have: ['eggs'], missing: [] });
  });

  it('normalises typed ingredients', () => {
    expect(parseIngredients(' Eggs, spring   Onion,, eggs ')).toEqual(['eggs', 'spring onion']);
  });
});

it('starter recipes follow section 10', () => {
  const count = (level: Level) => starterRecipes.filter((r) => r.level === level).length;
  expect([count(0), count(1), count(2), count(3)]).toEqual([20, 7, 3, 0]);
  expect(new Set(starterRecipes.map((r) => r.id)).size).toBe(30);
  const vocabulary = new Set(starterRecipes.flatMap((r) => r.ingredients));
  expect(vocabulary.size).toBeLessThanOrEqual(45);
  for (const r of starterRecipes) {
    expect(r.ingredients.length).toBeGreaterThanOrEqual(3);
    expect(r.ingredients.length).toBeLessThanOrEqual(6);
    expect(withoutBasics(r.ingredients)).toEqual(r.ingredients);
  }
});

describe('prompts', () => {
  const spec = readFileSync('docs/specs/mvp-handoff.md', 'utf8');
  const specPrompt = (title: string) => spec.split(`### ${title}`)[1]!.split('```')[1]!.trim();

  it('rate and cook: whole text equals the spec', () => {
    expect(ratePrompt('dinner', 'Pizza night')).toBe(
      specPrompt('Prompt 1').replace('{Slot}{, "name" if one was typed}', 'Dinner, "Pizza night"'));
    expect(cookPrompt(['eggs', 'rice'], 'on-plan', 5)).toBe(specPrompt('Prompt 2')
      .replace('{in-stock ingredients, comma-separated}', 'eggs, rice').replace('{mode line}', 'I want an on-plan meal (level 0).'));
  });

  it('rate: with and without a name', () => {
    expect(ratePrompt('dinner', 'Pizza night')).toContain(`\n\nThe meal: Dinner, "Pizza night". I'll attach a photo or describe it below. If I haven't`);
    expect(ratePrompt('snack', '')).toContain(`The meal: Snack. I'll attach`);
    expect(ratePrompt('snack', '')).toMatch(/^I use a simple[\s\S]*Why: <one sentence>$/);
  });

  it.each([
    ['on-plan', 5, 'I want an on-plan meal (level 0).'],
    ['worth-it', 5, "I have 5 points left this week and I'd like something more fun, costing at most 3."],
    ['worth-it', 2, "I have 2 points left this week and I'd like something more fun, costing at most 2."],
    ['worth-it', 0, 'I have no points left this week, so keep to on-plan meals (level 0) that still feel like a treat.'],
    ['worth-it', -2, 'I have no points left this week, so keep to on-plan meals (level 0) that still feel like a treat.'],
  ] as const)('cook: %s with %i free', (mode, free, line) => {
    expect(cookPrompt(['eggs', 'rice'], mode, free)).toContain(
      `In my kitchen: eggs, rice.\nI also have basics like oil, salt, pepper and common spices.\n\n${line}\n\nSuggest 3 meals`);
  });

  it('cook: empty pantry', () => {
    expect(cookPrompt([], 'on-plan', 5)).toContain("\n\nI haven't listed my ingredients yet. I'll tell you what I have below.\nI also have");
    expect(cookPrompt([], 'on-plan', 5)).not.toContain('In my kitchen');
  });

  it('recipe: some missing, on plan', () => {
    expect(recipePrompt(riceBowl, demoPantry)).toBe(`How do I make Chicken rice bowl?

I have: chicken, rice, spinach, tomatoes.
I'm missing: lime. Suggest a swap if there's an easy one.
I also have basics like oil, salt, pepper and common spices.

Give me quantities for 2 servings and the method in a few short steps. Keep it an everyday meal in a sensible portion. Please don't count calories.`);
  });

  it('recipe: nothing missing, nothing in stock, above level 0', () => {
    expect(recipePrompt(omelette, demoPantry)).not.toContain("I'm missing");
    expect(recipePrompt(omelette, [])).not.toContain('I have:');
    expect(recipePrompt({ ...omelette, level: 1 }, [])).toContain('short steps. Please don');
  });
});

describe('week row note', () => {
  const [past, today, future] = ['2026-12-16', '2026-12-17', '2026-12-18'] as const;
  const entry = (level: Level, name = ''): Entry => ({ id: name, date: today, slot: 'snack', level, name, createdAt: 0 });
  const hold = { id: 'h', date: today, points: 3, label: '' };
  it.each([
    [today, [entry(1, 'Cookie'), entry(2), entry(3, 'Feast'), entry(1, 'Wine')], undefined, 'Cookie, Treat +2 more'],
    [today, [entry(0, 'Soup')], undefined, 'All on plan'],
    [today, [], undefined, 'Nothing logged'],
    [past, [], hold, 'Nothing logged'],
    [future, [], undefined, 'Nothing planned'],
    [future, [], hold, 'Held'],
    [today, [entry(0)], { ...hold, label: 'Dinner out' }, 'Dinner out'],
    [today, [entry(2, 'Pizza')], hold, 'Pizza'],
  ])('%s %#', (date, entries, h, text) => expect(dayNote({ date, today, entries, hold: h }).text).toBe(text));
});
