/**
 * addPages.js ("Add Pages" page)
 * Lets children bring coloring pages from real websites into Little Color World:
 *   - open live coloring websites (with a search word)
 *   - paste a copied image (Ctrl+V), upload/drag a file, or paste an image link
 *   - live search of free pages on Wikimedia Commons
 * The picture is turned into clean black & white line art and saved in LocalStorage.
 */
import Swal from 'sweetalert2';
import { initPage, esc, swalTheme, goTo } from '../core/common.js';
import { refreshEffects } from '../core/effects.js';
import { CATEGORIES, getAddedPages, getCategory } from '../data/catalog.js';
import { WEBSITES, websiteLink, searchWikimedia } from '../data/webSources.js';
import { loadImage, toLineArt, fileToDataURL } from '../core/imageTools.js';
import * as store from '../core/storage.js';

initPage('add');

const $ = (id) => document.getElementById(id);
let sourceImage = null;   // the loaded picture (HTMLImageElement)
let sourceLabel = '';     // where it came from
let lineArtUrl = '';      // processed coloring page (PNG data URL)

/* ------------------------------------------------------- step 1 websites */
function renderSites() {
  const q = $('siteQuery').value;
  $('siteCards').innerHTML = WEBSITES.map((s) => `
    <div class="col-md-4">
      <div class="site-card" data-tilt="6">
        <div class="site-mark">${s.mark}</div>
        <h3>${s.name}</h3>
        <span class="domain">${s.domain}</span>
        <p>${s.text}</p>
        <a class="btn btn-main w-100" href="${websiteLink(s, q)}" target="_blank" rel="noopener noreferrer">
          ${q.trim() ? `Search “${esc(q.trim())}”` : 'Open Website'}
        </a>
      </div>
    </div>`).join('');
  refreshEffects($('siteCards'));
}
$('siteQuery').addEventListener('input', renderSites);

/* ------------------------------------------------------- step 2 sources */
async function useImage(src, label, { crossOrigin = false } = {}) {
  try {
    sourceImage = await loadImage(src, crossOrigin);
    // reading the pixels fails if the website does not allow it (CORS) -> test it now
    toLineArt(sourceImage, { threshold: 170, thicken: false });
  } catch {
    sourceImage = null;
    Swal.fire({
      ...swalTheme,
      title: 'This link is blocked',
      html: 'Right-click the picture, choose <b>Copy image</b> and press <b>Ctrl + V</b> here.<br>Or save it and upload the file.',
      confirmButtonText: 'OK',
    });
    return;
  }
  sourceLabel = label;
  $('originalImg').src = src;
  if (!$('pageTitleInput').value) $('pageTitleInput').value = guessTitle(label);
  $('previewStep').hidden = false;
  updateLineArt();
  $('previewStep').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function guessTitle(label) {
  const name = label.split('/').pop().split('?')[0]
    .replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ')
    .replace(/coloring|colouring|page|printable|\d+/gi, '').trim();
  return name ? name.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40) : 'My Coloring Page';
}

async function useFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    Swal.fire({ ...swalTheme, title: 'Please choose a picture', text: 'PNG, JPG, WEBP or SVG.' });
    return;
  }
  await useImage(await fileToDataURL(file), file.name || 'Pasted picture');
}

$('fileInput').addEventListener('change', (e) => useFile(e.target.files[0]));

const drop = $('dropZone');
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  const file = e.dataTransfer.files?.[0];
  if (file) { useFile(file); return; }
  const url = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
  if (url) { $('urlInput').value = url.trim(); loadFromUrl(); }
});

// Ctrl+V anywhere on the page
document.addEventListener('paste', (e) => {
  if (e.target.matches('input, textarea')) return;
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (item) { e.preventDefault(); useFile(item.getAsFile()); return; }
  const text = e.clipboardData?.getData('text');
  if (text && /^https?:\/\//.test(text.trim())) { $('urlInput').value = text.trim(); loadFromUrl(); }
});

$('pasteBtn').addEventListener('click', async () => {
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const type = item.types.find((t) => t.startsWith('image/'));
      if (type) {
        const blob = await item.getType(type);
        await useFile(new File([blob], 'Pasted picture', { type }));
        return;
      }
    }
    Swal.fire({ ...swalTheme, title: 'Nothing copied yet', text: 'Right-click a picture and choose Copy image first.' });
  } catch {
    Swal.fire({ ...swalTheme, title: 'Press Ctrl + V instead', text: 'Your browser blocked this button. Press Ctrl + V (Cmd + V on Mac) on this page.' });
  }
});

function loadFromUrl() {
  const url = $('urlInput').value.trim();
  if (!/^https?:\/\//i.test(url)) {
    Swal.fire({ ...swalTheme, title: 'Please paste a picture link', text: 'It should start with https://' });
    return;
  }
  useImage(url, url, { crossOrigin: true });
}
$('urlBtn').addEventListener('click', loadFromUrl);
$('urlInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadFromUrl(); });

/* ----------------------------------------------- live Wikimedia search */
async function runWikiSearch() {
  const term = $('wikiQuery').value.trim() || 'animal';
  const box = $('wikiResults');
  box.innerHTML = '<div class="col-12 text-center py-3"><div class="spinner-border" style="color:var(--pink)"></div></div>';
  try {
    const results = await searchWikimedia(term);
    if (!results.length) {
      box.innerHTML = '<div class="col-12 empty-msg">No pages found. Try another word.</div>';
      return;
    }
    box.innerHTML = results.map((r, i) => `
      <div class="col-4 col-md-3 col-lg-2">
        <button class="wiki-result" data-index="${i}" title="${esc(r.title)}">
          <img src="${r.thumb}" alt="${esc(r.title)}" loading="lazy">
          <span>${esc(r.title)}</span>
        </button>
      </div>`).join('');
    box.onclick = (e) => {
      const btn = e.target.closest('.wiki-result');
      if (!btn) return;
      const r = results[Number(btn.dataset.index)];
      $('pageTitleInput').value = r.title.slice(0, 40);
      useImage(r.full, `Wikimedia Commons – ${r.pageUrl}`, { crossOrigin: true });
    };
  } catch (err) {
    box.innerHTML = `<div class="col-12 empty-msg">${esc(err.message || 'Live search failed. Check your internet connection.')}</div>`;
  }
}
$('wikiBtn').addEventListener('click', runWikiSearch);
$('wikiQuery').addEventListener('keydown', (e) => { if (e.key === 'Enter') runWikiSearch(); });

/* ------------------------------------------------------ step 3 adjust */
function updateLineArt() {
  if (!sourceImage) return;
  const threshold = Number($('threshold').value);
  lineArtUrl = toLineArt(sourceImage, { threshold, thicken: $('thicken').checked });
  $('lineArtImg').src = lineArtUrl;
}
$('threshold').addEventListener('input', updateLineArt);
$('thicken').addEventListener('change', updateLineArt);

$('pageCategoryInput').innerHTML = CATEGORIES.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');

$('savePageBtn').addEventListener('click', async () => {
  if (!lineArtUrl) return;
  const page = {
    id: store.uid('my'),
    title: $('pageTitleInput').value.trim() || 'My Coloring Page',
    category: $('pageCategoryInput').value,
    source: sourceLabel,
  };
  try {
    store.addImportedPage(page, lineArtUrl);
  } catch (err) {
    Swal.fire({ ...swalTheme, title: 'Could not save', text: err.message });
    return;
  }
  renderAdded();
  const r = await Swal.fire({
    ...swalTheme,
    title: 'Page added!',
    html: `<b>${esc(page.title)}</b> is now in <b>${getCategory(page.category).name}</b>.`,
    imageUrl: lineArtUrl, imageWidth: 200, showCancelButton: true,
    confirmButtonText: 'Color It Now', cancelButtonText: 'Add Another',
    customClass: { ...swalTheme.customClass, image: 'preview-img' },
  });
  if (r.isConfirmed) goTo(`studio.html?page=${encodeURIComponent(page.id)}`);
  else {
    $('previewStep').hidden = true;
    $('pageTitleInput').value = '';
    $('urlInput').value = '';
    sourceImage = null;
    lineArtUrl = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

/* --------------------------------------------------- added pages list */
function renderAdded() {
  const pages = getAddedPages();
  $('addedList').innerHTML = pages.map((p) => `
    <div class="col-6 col-md-3 col-lg-2">
      <div class="fav-page added" data-id="${p.id}">
        <img src="${p.src}" alt="${esc(p.title)}">
        <span>${esc(p.title)}</span>
        <div class="card-actions mt-2">
          <a class="btn btn-main btn-sm" href="studio.html?page=${encodeURIComponent(p.id)}">Color</a>
          <button class="btn btn-soft btn-icon btn-sm" data-delete="${p.id}" title="Delete"><i class="bi bi-trash3"></i></button>
        </div>
      </div>
    </div>`).join('');
  $('addedEmpty').hidden = pages.length > 0;
}
$('addedList').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-delete]');
  if (!btn) return;
  const r = await Swal.fire({ ...swalTheme, title: 'Delete this page?', showCancelButton: true, confirmButtonText: 'Delete', cancelButtonText: 'Cancel' });
  if (r.isConfirmed) { store.deleteImportedPage(btn.dataset.delete); renderAdded(); }
});

renderSites();
renderAdded();
