/**
 * library.js (Coloring Books page)
 * Centered heading + search, category tabs, and equal-size animated picture
 * cards with preview, favorites, selection and the Reset buttons that make a
 * colored page fresh again for the next child.
 */
import Swal from 'sweetalert2';
import { initPage, esc, swalTheme, goTo } from '../core/common.js';
import { refreshEffects } from '../core/effects.js';
import { CATEGORIES, getAllPages, getCategory } from '../data/catalog.js';
import * as store from '../core/storage.js';

initPage('library');

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let currentTab = params.get('cat') || 'all';
let selectedId = null;

const TABS = [
  { id: 'all', name: 'All' },
  ...CATEGORIES,
  { id: 'mine', name: 'My Pages' },
  { id: 'favorites', name: 'Favorites' },
];

const studioUrl = (id) => `studio.html?page=${encodeURIComponent(id)}`;

function renderTabs() {
  $('categoryTabs').innerHTML = TABS.map((t) => `
    <button class="cat-tab ${t.id === currentTab ? 'active' : ''}" data-tab="${t.id}">${t.name}</button>`).join('')
    + '<button class="cat-tab reset-all" id="resetAllBtn" title="Make every page fresh again">Reset All</button>';
}

function pagesForTab() {
  const query = $('searchInput').value.trim().toLowerCase();
  const favs = store.getFavorites();
  return getAllPages().filter((p) => {
    if (currentTab === 'mine' && p.builtIn) return false;
    if (currentTab === 'favorites' && !favs.includes(p.id)) return false;
    if (CATEGORIES.some((c) => c.id === currentTab) && p.category !== currentTab) return false;
    if (query && !`${p.title} ${p.category}`.toLowerCase().includes(query)) return false;
    return true;
  });
}

function statusChip(progress) {
  if (!progress) return '<span class="status">New</span>';
  if (progress.lastScore != null) return `<span class="status done">Score ${progress.lastScore}</span>`;
  return '<span class="status progress-s">In progress</span>';
}

function renderGrid() {
  const pages = pagesForTab();
  const favs = store.getFavorites();
  $('pageGrid').innerHTML = pages.map((p, i) => {
    const progress = store.getProgress(p.id);
    const cat = getCategory(p.category);
    const fav = favs.includes(p.id);
    return `
    <div class="col-6 col-md-4 col-xl-3" data-reveal style="--d:${Math.min(i, 8) * 0.05}s">
      <article class="page-card ${p.id === selectedId ? 'selected' : ''}" data-id="${p.id}" data-tilt="6" tabindex="0" aria-label="${esc(p.title)}">
        <div class="thumb">
          <img src="${progress?.thumb || p.src}" alt="${esc(p.title)} coloring page" loading="lazy">
          ${statusChip(progress)}
          <button class="fav-btn ${fav ? 'on' : ''}" data-action="fav" title="${fav ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${fav}">
            <i class="bi ${fav ? 'bi-heart-fill' : 'bi-heart'}"></i>
          </button>
        </div>
        <div class="card-body-lcw">
          <h3 title="${esc(p.title)}">${esc(p.title)}</h3>
          <div class="card-meta">
            <span class="tone tone-${p.category}">${cat ? cat.name : 'My page'}</span>
            ${!p.builtIn ? '<span class="tone tone-mine">Added</span>' : ''}
          </div>
          <div class="card-actions">
            <a class="btn btn-main btn-sm" href="${studioUrl(p.id)}">Color</a>
            <button class="btn btn-soft btn-icon btn-sm" data-action="preview" title="Preview"><i class="bi bi-eye"></i></button>
            ${progress ? '<button class="btn btn-soft btn-icon btn-sm" data-action="reset" title="Reset for next artist"><i class="bi bi-arrow-counterclockwise"></i></button>' : ''}
            ${!p.builtIn ? '<button class="btn btn-soft btn-icon btn-sm" data-action="delete" title="Delete page"><i class="bi bi-trash3"></i></button>' : ''}
          </div>
        </div>
      </article>
    </div>`;
  }).join('');

  const empty = $('emptyMsg');
  empty.hidden = pages.length > 0;
  if (!pages.length) {
    empty.innerHTML = currentTab === 'mine'
      ? 'No added pages yet. <a href="add-pages.html">Add one from a website</a>.'
      : currentTab === 'favorites' ? 'Tap the heart on a picture to keep it here.' : 'No pictures found.';
  }
  refreshEffects($('pageGrid'));
}

function select(id) {
  selectedId = id;
  const page = getAllPages().find((p) => p.id === id);
  document.querySelectorAll('.page-card').forEach((c) => c.classList.toggle('selected', c.dataset.id === id));
  if (!page) { $('selectBar').hidden = true; return; }
  $('selectBar').hidden = false;
  $('selectThumb').src = store.getProgress(id)?.thumb || page.src;
  $('selectTitle').textContent = page.title;
  $('startBtn').href = studioUrl(id);
}

async function handleAction(action, id) {
  const page = getAllPages().find((p) => p.id === id);
  if (!page) return;
  if (action === 'fav') {
    store.toggleFavorite(id);
    const on = store.isFavorite(id);
    const btn = document.querySelector(`.page-card[data-id="${CSS.escape(id)}"] .fav-btn`);
    btn.classList.toggle('on', on);
    btn.innerHTML = `<i class="bi ${on ? 'bi-heart-fill' : 'bi-heart'}"></i>`;
    if (currentTab === 'favorites') renderGrid();
  } else if (action === 'preview') {
    const r = await Swal.fire({
      ...swalTheme,
      title: page.title,
      imageUrl: store.getProgress(id)?.thumb || page.src,
      imageWidth: 380,
      imageAlt: page.title,
      showCancelButton: true,
      confirmButtonText: 'Start Coloring',
      cancelButtonText: 'Close',
      customClass: { ...swalTheme.customClass, image: 'preview-img' },
    });
    if (r.isConfirmed) goTo(studioUrl(id));
  } else if (action === 'reset') {
    const r = await Swal.fire({
      ...swalTheme,
      title: 'Reset this page?',
      text: 'It becomes a fresh page for the next artist.',
      showCancelButton: true, confirmButtonText: 'Reset', cancelButtonText: 'Cancel',
    });
    if (r.isConfirmed) {
      store.clearProgress(id);
      renderGrid();
      if (selectedId === id) select(id);
    }
  } else if (action === 'delete') {
    const r = await Swal.fire({
      ...swalTheme, title: 'Delete this page?', text: page.title,
      showCancelButton: true, confirmButtonText: 'Delete', cancelButtonText: 'Cancel',
    });
    if (r.isConfirmed) {
      store.deleteImportedPage(id);
      if (selectedId === id) select(null);
      renderGrid();
    }
  }
}

async function resetAll() {
  const r = await Swal.fire({
    ...swalTheme,
    title: 'Reset all pages?',
    text: 'Every page becomes fresh again. Your gallery is kept.',
    showCancelButton: true, confirmButtonText: 'Reset All', cancelButtonText: 'Cancel',
  });
  if (!r.isConfirmed) return;
  store.clearAllProgress();
  renderGrid();
  Swal.fire({ ...swalTheme, title: 'All pages are fresh!', icon: 'success', timer: 1300, showConfirmButton: false });
}

$('categoryTabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.cat-tab');
  if (!btn) return;
  if (btn.id === 'resetAllBtn') { resetAll(); return; }
  currentTab = btn.dataset.tab;
  history.replaceState(null, '', currentTab === 'all' ? 'library.html' : `?cat=${currentTab}`);
  renderTabs();
  renderGrid();
});

$('pageGrid').addEventListener('click', (e) => {
  const card = e.target.closest('.page-card');
  if (!card) return;
  const actionBtn = e.target.closest('[data-action]');
  if (actionBtn) { handleAction(actionBtn.dataset.action, card.dataset.id); return; }
  if (e.target.closest('a')) return;
  select(card.dataset.id);
});

$('pageGrid').addEventListener('keydown', (e) => {
  const card = e.target.closest('.page-card');
  if (card && e.key === 'Enter' && e.target === card) select(card.dataset.id);
});

$('searchInput').addEventListener('input', renderGrid);

renderTabs();
renderGrid();
