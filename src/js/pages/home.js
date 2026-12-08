/**
 * home.js (Home page)
 * Two sections: the hero (with the 3D book) and "How It Works".
 */
import { initPage } from '../core/common.js';
import { getAllPages } from '../data/catalog.js';
import { createBook } from '../core/book3d.js';

initPage('home');

const pages = getAllPages().filter((p) => p.builtIn);
const pick = ['animals-cat', 'nature-sunflower', 'food-cupcake', 'kids-teddy', 'fruits-strawberry']
  .map((id) => pages.find((p) => p.id === id));

createBook(document.getElementById('heroBook'), pick, { logo: `${import.meta.env.BASE_URL}logo.svg` });
