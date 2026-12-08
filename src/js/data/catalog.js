/**
 * catalog.js
 * The list of the five coloring categories and every built-in coloring page.
 * Pages that children add from websites are merged in from LocalStorage.
 */
import { getImportedPages, getImportedImage } from '../core/storage.js';

const BASE = import.meta.env.BASE_URL;

export const CATEGORIES = [
  { id: 'animals', name: 'Animals' },
  { id: 'nature', name: 'Nature' },
  { id: 'kids', name: 'Kids' },
  { id: 'fruits', name: 'Fruits' },
  { id: 'food', name: 'Food' },
];

// [category, file name, title] -> files live in public/coloring-pages/<category>/<file>.svg
const BUILT_IN = [
  ['animals', 'cat', 'Happy Cat'],
  ['animals', 'elephant', 'Little Elephant'],
  ['animals', 'butterfly', 'Garden Butterfly'],
  ['animals', 'owl', 'Night Owl'],
  ['nature', 'sunflower', 'Sunny Sunflower'],
  ['nature', 'tree', 'Apple Tree Hill'],
  ['nature', 'rainbow', 'Rainbow Mountains'],
  ['nature', 'garden', 'Tulip Garden'],
  ['kids', 'teddy', 'Teddy Bear'],
  ['kids', 'house', 'Cozy House'],
  ['kids', 'car', 'Little Car'],
  ['kids', 'rocket', 'Space Rocket'],
  ['fruits', 'apple', 'Big Red Apple'],
  ['fruits', 'strawberry', 'Sweet Strawberry'],
  ['fruits', 'pineapple', 'Pineapple Party'],
  ['fruits', 'fruit-bowl', 'Fruit Bowl'],
  ['food', 'cupcake', 'Yummy Cupcake'],
  ['food', 'pizza', 'Pizza Slice'],
  ['food', 'ice-cream', 'Ice Cream Cone'],
  ['food', 'burger', 'Burger Meal'],
].map(([category, file, title]) => ({
  id: `${category}-${file}`,
  category,
  title,
  type: 'svg',
  src: `${BASE}coloring-pages/${category}/${file}.svg`,
  builtIn: true,
}));

export function getCategory(id) {
  return CATEGORIES.find((c) => c.id === id) || null;
}

export function getAddedPages() {
  return getImportedPages().map((p) => ({
    ...p,
    type: 'image',
    src: getImportedImage(p.id),
    builtIn: false,
  }));
}

export function getAllPages() {
  return [...BUILT_IN, ...getAddedPages()];
}

export function getPage(id) {
  return getAllPages().find((p) => p.id === id) || null;
}
