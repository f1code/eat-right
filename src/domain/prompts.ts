import type { CookMode } from './recipes';
import { splitByStock } from './recipes';
import { capitalise, type Recipe, type Slot } from './types';

export const ratePrompt = (slot: Slot, name: string) => `I use a simple weekly points system to keep my eating on track, and I'd like your help rating one meal.

The scale:
0 = On plan: a normal, everyday meal in a sensible portion.
1 = A little extra: a bigger portion than usual, or a dessert, or a drink with calories.
2 = Treat: clearly indulgent food, such as pizza, a burger with fries, or takeaway.
3 = Big one: a feast or a night out, with several indulgent things together.

Judge the whole meal against a normal balanced meal, looking at both what it is and how much there is. Please don't estimate calories or grams. If it sits between two levels, pick one and tell me it was close.

The meal: ${capitalise(slot)}${name ? `, "${name}"` : ''}. I'll attach a photo or describe it below. If I haven't given you either, ask me for one.

Please answer like this:
Level: <0, 1, 2 or 3> (<name of the level>)
Why: <one sentence>`;

function modeLine(mode: CookMode, free: number) {
  if (mode === 'on-plan') return 'I want an on-plan meal (level 0).';
  if (free >= 1) return `I have ${free} points left this week and I'd like something more fun, costing at most ${Math.min(free, 3)}.`;
  return 'I have no points left this week, so keep to on-plan meals (level 0) that still feel like a treat.';
}

export const cookPrompt = (inStock: string[], mode: CookMode, free: number) => `Help me decide what to cook. I use a simple weekly points system to keep my eating on track:
0 = On plan: a normal, everyday meal in a sensible portion.
1 = A little extra: a bigger portion than usual, or a dessert, or a drink with calories.
2 = Treat: clearly indulgent food, such as pizza, a burger with fries, or takeaway.
3 = Big one: a feast or a night out.

${inStock.length ? `In my kitchen: ${inStock.join(', ')}.` : "I haven't listed my ingredients yet. I'll tell you what I have below."}
I also have basics like oil, salt, pepper and common spices.

${modeLine(mode, free)}

Suggest 3 meals I can make mostly from what I have. For each one, give:
- the name and its level on my scale
- anything I'd need to buy (ideally nothing, two items at most)
- the method in a few short steps

Keep them realistic for a normal evening, and please don't count calories. I may add photos of my fridge or more details below.`;

export function recipePrompt(recipe: Recipe, inStock: string[]) {
  const { have, missing } = splitByStock(recipe, inStock);
  return [
    `How do I make ${recipe.name}?`,
    '',
    ...(have.length ? [`I have: ${have.join(', ')}.`] : []),
    ...(missing.length ? [`I'm missing: ${missing.join(', ')}. Suggest a swap if there's an easy one.`] : []),
    'I also have basics like oil, salt, pepper and common spices.',
    '',
    `Give me quantities for 2 servings and the method in a few short steps. ${
      recipe.level === 0 ? 'Keep it an everyday meal in a sensible portion. ' : ''}Please don't count calories.`,
  ].join('\n');
}
