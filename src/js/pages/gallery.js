/**
 * gallery.js (My Gallery page)
 * Saved artworks: view, continue coloring, download, favorite, delete.
 * Also lists the coloring pages marked as favorite in Coloring Books.
 */
import Swal from 'sweetalert2';
import { initPage, esc, miniStars, formatDate, swalTheme, goTo } from '../core/common.js';
import { refreshEffects } from '../core/effects.js';
import { getAllPages, getCategory } from '../data/catalog.js';
import * as store from '../core/storage.js';

initPage('gallery');

const $ = (id) => document.getElementById(id);
let filter = 'all';
const continueUrl = (g) => `studio.html?page=${encodeURIComponent(g.pageId)}&gallery=${g.id}`;

function renderArtworks() {
  const items = store.getGallery().filter((g) => filter === 'all' || g.favorite);
  $('artGrid').innerHTML = items.map((g, i) => {
    const cat = getCategory(g.category);
    return `
    <div class="col-6 col-md-4 col-xl-3" data-reveal style="--d:${Math.min(i, 8) * 0.05}s">
      <article class="art-card" data-id="${g.id}" data-tilt="6">
        <div class="thumb" data-action="view" title="Open">
          <img src="${g.image}" alt="${esc(g.title)} artwork">
          <button class="fav-btn ${g.favorite ? 'on' : ''}" data-action="fav" title="Favorite" aria-pressed="${!!g.favorite}">
            <i class="bi ${g.favorite ? 'bi-star-fill' : 'bi-star'}"></i>
          </button>
        </div>
        <div class="card-body-lcw">
          <h3 title="${esc(g.title)}">${esc(g.title)}</h3>
          <div class="card-meta">
            <span class="tone tone-${g.category}">${cat ? cat.name : 'My page'}</span>
            <small class="text-muted">${formatDate(g.updatedAt)}</small>
          </div>
          <div class="art-score">${g.score != null ? `${miniStars(g.stars || 1)} <b>${g.score}</b>/100` : 'Not scored yet'}</div>
          <div class="card-actions">
            <a class="btn btn-main btn-sm" href="${continueUrl(g)}">Continue</a>
            <button class="btn btn-soft btn-icon btn-sm" data-action="download" title="Download"><i class="bi bi-download"></i></button>
            <button class="btn btn-soft btn-icon btn-sm" data-action="delete" title="Delete"><i class="bi bi-trash3"></i></button>
          </div>
        </div>
      </article>
    </div>`;
  }).join('');
  $('artEmpty').hidden = items.length > 0;
  if (!items.length && filter === 'fav') {
    $('artEmpty').querySelector('p').textContent = 'No favorite artworks yet. Tap the star on an artwork.';
  } else {
    $('artEmpty').querySelector('p').textContent = 'No artworks yet. Color a picture and save it to your gallery.';
  }
  refreshEffects($('artGrid'));
}

function renderFavoritePages() {
  const favs = store.getFavorites();
  const pages = getAllPages().filter((p) => favs.includes(p.id));
  $('favPages').innerHTML = pages.map((p) => `
    <div class="col-4 col-md-3 col-lg-2" data-reveal>
      <a class="fav-page" href="studio.html?page=${encodeURIComponent(p.id)}" data-tilt="8">
        <img src="${store.getProgress(p.id)?.thumb || p.src}" alt="${esc(p.title)}">
        <span>${esc(p.title)}</span>
      </a>
    </div>`).join('');
  $('favEmpty').hidden = pages.length > 0;
  refreshEffects($('favPages'));
}

$('artGrid').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  const card = e.target.closest('.art-card');
  if (!btn || !card) return;
  const item = store.getGalleryItem(card.dataset.id);
  if (!item) return;
  const action = btn.dataset.action;

  if (action === 'fav') {
    e.stopPropagation();
    store.updateGalleryItem(item.id, { favorite: !item.favorite });
    renderArtworks();
  } else if (action === 'view') {
    const r = await Swal.fire({
      ...swalTheme,
      title: item.title,
      html: item.score != null ? `${miniStars(item.stars || 1)} <b>${item.score}</b>/100` : '',
      imageUrl: item.image, imageWidth: 420, imageAlt: item.title,
      showCancelButton: true, confirmButtonText: 'Continue Coloring', cancelButtonText: 'Close',
      customClass: { ...swalTheme.customClass, image: 'preview-img' },
    });
    if (r.isConfirmed) goTo(continueUrl(item));
  } else if (action === 'download') {
    const a = document.createElement('a');
    a.href = item.image;
    a.download = `${item.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.jpg`;
    a.click();
  } else if (action === 'delete') {
    const r = await Swal.fire({
      ...swalTheme, title: 'Delete this artwork?', imageUrl: item.image, imageWidth: 160,
      showCancelButton: true, confirmButtonText: 'Delete', cancelButtonText: 'Cancel',
      customClass: { ...swalTheme.customClass, image: 'preview-img' },
    });
    if (r.isConfirmed) {
      store.deleteGalleryItem(item.id);
      renderArtworks();
      $('storageUsed').textContent = store.storageUsedKB();
    }
  }
});

document.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
  filter = b.dataset.filter;
  document.querySelectorAll('[data-filter]').forEach((x) => x.classList.toggle('active', x === b));
  renderArtworks();
}));

renderArtworks();
renderFavoritePages();
$('storageUsed').textContent = store.storageUsedKB();
