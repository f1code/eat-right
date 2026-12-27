import type { Level, Recipe } from '../domain/types';

const starter = (level: Level, name: string, ingredients: string): Recipe => ({
  id: `starter:${name.toLowerCase().replace(/[^a-z]+/g, '-')}`,
  name, level, ingredients: ingredients.split(', '), note: '', source: 'starter',
});

export const starterRecipes: Recipe[] = [
  starter(0, 'Chicken rice bowl', 'chicken, rice, spinach, tomatoes, lime'),
  starter(0, 'Tomato egg fried rice', 'rice, eggs, tomatoes, spring onion'),
  starter(0, 'Lentil soup', 'lentils, carrots, onion, garlic, tomatoes'),
  starter(0, 'Chickpea and spinach curry', 'chickpeas, coconut milk, curry paste, spinach, rice'),
  starter(0, 'Vegetable noodle stir-fry', 'noodles, broccoli, carrots, peppers, soy sauce'),
  starter(0, 'Tomato pasta', 'pasta, tomatoes, garlic, onion'),
  starter(0, 'Tuna and sweetcorn pasta', 'pasta, tuna, sweetcorn, tomatoes'),
  starter(0, 'Salmon with potatoes and broccoli', 'salmon, potatoes, broccoli, lemon'),
  starter(0, 'Greek salad', 'tomatoes, cucumber, feta, onion'),
  starter(0, 'Shakshuka', 'eggs, tomatoes, peppers, onion, garlic'),
  starter(0, 'Bean chilli', 'beans, tomatoes, onion, peppers, rice'),
  starter(0, 'Mushroom omelette', 'eggs, mushrooms, cheese'),
  starter(0, 'Chicken wrap', 'tortillas, chicken, lettuce, cucumber, yoghurt'),
  starter(0, 'Chicken noodle soup', 'chicken, noodles, carrots, onion, garlic'),
  starter(0, 'Baked potatoes with beans', 'potatoes, beans, cheese'),
  starter(0, 'Pea risotto', 'rice, peas, onion, cheese'),
  starter(0, 'Egg and lettuce sandwich', 'eggs, bread, lettuce'),
  starter(0, 'Avocado toast with egg', 'bread, avocado, eggs, lemon'),
  starter(0, 'Roast vegetables with chickpeas', 'chickpeas, courgette, peppers, onion, yoghurt'),
  starter(0, 'Lemon chicken with rice', 'chicken, rice, lemon, broccoli'),
  starter(1, 'Pesto pasta with mozzarella', 'pasta, pesto, mozzarella'),
  starter(1, 'Creamy mushroom pasta', 'pasta, mushrooms, milk, cheese, garlic'),
  starter(1, 'Pancakes', 'flour, eggs, milk, butter'),
  starter(1, 'Cheese toastie', 'bread, cheese, butter'),
  starter(1, 'Sausages and mash', 'sausages, potatoes, butter, milk, peas'),
  starter(1, 'Coconut chicken curry', 'chicken, coconut milk, curry paste, rice'),
  starter(1, 'Spinach and feta quiche', 'flour, butter, eggs, spinach, feta'),
  starter(2, 'Homemade pizza', 'flour, tomatoes, mozzarella'),
  starter(2, 'Cheeseburgers', 'minced beef, bread, cheese, lettuce, tomatoes'),
  starter(2, 'Mac and cheese', 'pasta, cheese, milk, butter, flour'),
];
