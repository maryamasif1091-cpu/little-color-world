/**
 * studio.js (Coloring Studio page)
 * Connects all the studio parts together:
 *   fill layer (SVG.js or bucket fill) + brush layer (Fabric.js) + outlines on top,
 *   tools, undo/redo, auto-save, gallery, reset and the automatic evaluation.
 *
 * URL:  studio.html?page=<pageId>              -> color a page
 *       studio.html?page=<pageId>&gallery=<id> -> continue a saved gallery artwork
 */
import Swal from 'sweetalert2';
import { initPage, esc, miniStars, starRatingFor, swalTheme, goTo } from '../core/common.js';
import { getPage, getCategory } from '../data/catalog.js';
import * as store from '../core/storage.js';
import { ART_SIZE, createCanvas } from '../core/imageTools.js';
import { History } from '../studio/history.js';
import { SvgFillLayer } from '../studio/svgFillLayer.js';
import { RasterFillLayer } from '../studio/rasterFillLayer.js';
import { BrushLayer } from '../studio/brushLayer.js';
import { evaluateArtwork } from '../studio/evaluator.js';
import { showEvaluationPopup } from '../studio/evaluationPopup.js';

initPage('library');

const PALETTE = [
  '#ff4d4d', '#ff9f43', '#ffd93d', '#8ee36b', '#2ecc71', '#1abc9c',
  '#5dade2', '#3867d6', '#8e44ad', '#c39bd3', '#ff6fa8', '#ffc0d9',
  '#a0522d', '#e0b084', '#ffdab9', '#9e9e9e', '#333333', '#ffffff',
];
const EVAL_SIZE = 300; // evaluation works on a 300x300 copy (fast and accurate enough)

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const page = getPage(params.get('page'));
let galleryId = params.get('gallery');

const state = {
  mode: 'fill',
  color: '#ff6fa8',
  stats: { fills: 0, strokes: 0, erases: 0 },
  seconds: 0,
  lastScore: null,
  bestScore: null,
  regionMap: null,
};
let fill;   // SvgFillLayer or RasterFillLayer
let brush;  // BrushLayer
let undoStack;
let saveTimer;

/* ================================================================ start */
start().catch((err) => {
  console.error(err);
  $('stageLoading').innerHTML = `<p>${esc(err.message)}</p>
    <a class="btn btn-main" href="library.html">Back to Coloring Books</a>`;
});

async function start() {
  if (!page) throw new Error('This coloring page was not found. Please choose one from the library.');
  const cat = getCategory(page.category);
  document.title = `${page.title} · Coloring Studio`;
  $('pageTitle').textContent = page.title;
  $('pageCategory').textContent = cat ? cat.name : 'My page';
  $('pageCategory').classList.add(`tone-${page.category}`);

  if (page.type === 'svg') {
    const res = await fetch(page.src);
    if (!res.ok) throw new Error('Could not load the coloring page file.');
    fill = new SvgFillLayer(await res.text());
    fill.mount($('layerBase'), $('layerLines'));
  } else {
    if (!page.src) throw new Error('The picture of this added page is missing.');
    fill = new RasterFillLayer(page.src);
    await fill.mount($('layerBase'), $('layerLines'));
  }
  brush = new BrushLayer($('brushCanvas'));
  undoStack = new History(updateUndoButtons);

  fill.onAction = (action) => recordAction(action);
  brush.onAction = (action) => recordAction(action);

  await restoreSavedWork();
  buildPalette();
  bindTools();
  setColor(state.color);
  setMode('fill');
  startTimer();
  $('stageLoading').remove();
}

/* ================================================== saving & restoring */
async function restoreSavedWork() {
  let saved = null;
  if (galleryId) {
    const item = store.getGalleryItem(galleryId);
    saved = item ? store.getGalleryState(galleryId) : null;
    if (saved) $('galleryBadge').classList.remove('d-none');
    else galleryId = null;
  }
  if (!saved) saved = store.getProgress(page.id);
  if (!saved) return;
  await fill.setState(saved.fill);
  await brush.setState(saved.brush);
  state.stats = { ...state.stats, ...(saved.stats || {}) };
  state.seconds = saved.seconds || 0;
  state.lastScore = saved.lastScore ?? null;
  state.bestScore = saved.bestScore ?? null;
  showLastScore();
}

function currentWork() {
  return {
    fill: fill.getState(),
    brush: brush.getState(),
    stats: state.stats,
    seconds: Math.round(state.seconds),
  };
}

function scheduleSave() {
  clearTimeout(saveTimer);
  $('saveStatus').textContent = '';
  saveTimer = setTimeout(saveProgressNow, 700);
}

async function saveProgressNow() {
  try {
    const thumb = (await renderArtwork(200)).toDataURL('image/jpeg', 0.8);
    store.saveProgress(page.id, {
      ...currentWork(), thumb, lastScore: state.lastScore, bestScore: state.bestScore,
    });
    $('saveStatus').textContent = 'Saved.';
  } catch (err) {
    $('saveStatus').textContent = err instanceof store.StorageFullError ? 'Storage is full.' : '';
  }
}

/* ======================================================= the actions */
function recordAction(action) {
  if (action.kind === 'fill') state.stats.fills += 1;
  if (action.kind === 'stroke') state.stats.strokes += 1;
  if (action.kind === 'erase') state.stats.erases += 1;
  undoStack.push(action);
  scheduleSave();
}

function updateUndoButtons() {
  $('undoBtn').disabled = !undoStack.canUndo;
  $('redoBtn').disabled = !undoStack.canRedo;
}

function isBlank() {
  return fill.isEmpty() && brush.isEmpty();
}

async function clearArtwork() {
  if (isBlank()) return;
  const ok = await Swal.fire({
    ...swalTheme, title: 'Clear all colors?', text: 'You can press Undo to bring them back.',
    showCancelButton: true, confirmButtonText: 'Clear', cancelButtonText: 'Cancel',
  });
  if (!ok.isConfirmed) return;
  const fillSnap = fill.snapshot();
  const brushSnap = brush.snapshot();
  fill.clearAll();
  brush.clearAll();
  undoStack.push({
    kind: 'clear',
    undo: () => { fill.restore(fillSnap); brush.restore(brushSnap); },
    redo: () => { fill.clearAll(); brush.clearAll(); },
  });
  scheduleSave();
}

/** Makes the page completely fresh again (colors, score, timer) for the next child. */
async function resetForNextArtist({ ask = true } = {}) {
  if (ask) {
    const ok = await Swal.fire({
      ...swalTheme, title: 'Ready for a new artist?',
      text: 'Colors, timer and score are cleared. Your gallery is kept.',
      showCancelButton: true, confirmButtonText: 'Reset Page', cancelButtonText: 'Cancel',
    });
    if (!ok.isConfirmed) return;
  }
  clearTimeout(saveTimer);
  fill.clearAll();
  brush.clearAll();
  undoStack.clear();
  state.stats = { fills: 0, strokes: 0, erases: 0 };
  state.seconds = 0;
  state.lastScore = null;
  state.bestScore = null;
  store.clearProgress(page.id);
  if (galleryId) {
    galleryId = null;
    $('galleryBadge').classList.add('d-none');
    window.history.replaceState(null, '', `?page=${encodeURIComponent(page.id)}`);
  }
  showLastScore();
  Swal.fire({
    ...swalTheme, title: 'Fresh page ready!', text: 'Next artist, your turn!', icon: 'success',
    timer: 1500, showConfirmButton: false,
  });
}

async function saveToGallery(result) {
  if (isBlank()) {
    Swal.fire({ ...swalTheme, title: 'Nothing to save yet', text: 'Color something first!' });
    return;
  }
  try {
    const image = (await renderArtwork(480)).toDataURL('image/jpeg', 0.88);
    const item = store.saveGalleryItem({
      id: galleryId || store.uid('art'),
      pageId: page.id,
      title: page.title,
      category: page.category,
      image,
      score: result?.total ?? state.lastScore,
      stars: result?.stars ?? null,
    }, currentWork());
    galleryId = item.id;
    window.history.replaceState(null, '', `?page=${encodeURIComponent(page.id)}&gallery=${item.id}`);
    $('galleryBadge').classList.remove('d-none');
    Swal.fire({
      ...swalTheme, title: 'Saved to My Gallery!', icon: 'success', showCancelButton: true,
      confirmButtonText: 'Keep Coloring', cancelButtonText: 'Open Gallery',
    }).then((r) => { if (r.dismiss === Swal.DismissReason.cancel) goTo('gallery.html'); });
  } catch (err) {
    Swal.fire({ ...swalTheme, title: 'Could not save', text: err.message });
  }
}

async function downloadPicture() {
  const canvas = await renderArtwork(ART_SIZE);
  const a = document.createElement('a');
  a.download = `${page.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-little-color-world.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}

/** Paints all layers (fill + brush + outlines) into one picture. */
async function renderArtwork(size) {
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  await fill.drawBase(ctx, size);
  brush.drawOn(ctx, size);
  await fill.drawLines(ctx, size);
  return canvas;
}

/* ===================================================== evaluation */
async function submitArtwork() {
  if (isBlank()) {
    Swal.fire({ ...swalTheme, title: 'Your page is empty', text: 'Color your picture first!' });
    return;
  }
  $('submitBtn').disabled = true;
  try {
    if (!state.regionMap) state.regionMap = await fill.buildRegionMap(EVAL_SIZE);
    const map = state.regionMap;
    const result = evaluateArtwork({
      map,
      fillMask: fill.fillMask(map),
      brushMask: brush.coverageMask(map.size),
      strokes: brush.strokePoints(),
      colors: new Set([...fill.colorsUsed(), ...brush.colorsUsed()]),
      stats: { ...state.stats, seconds: state.seconds },
      artSize: ART_SIZE,
    });
    state.lastScore = result.total;
    state.bestScore = Math.max(state.bestScore ?? 0, result.total);
    showLastScore();
    await saveProgressNow();

    const thumbnail = (await renderArtwork(160)).toDataURL('image/jpeg', 0.85);
    const choice = await showEvaluationPopup(result, { thumbnail });
    if (choice === 'save') await saveToGallery(result);
    if (choice === 'reset') await resetForNextArtist({ ask: false });
  } finally {
    $('submitBtn').disabled = false;
  }
}

function showLastScore() {
  const card = $('lastScoreCard');
  if (state.lastScore == null) { card.hidden = true; return; }
  card.hidden = false;
  $('lastScore').innerHTML = `<b>${state.lastScore}</b><span class="text-muted">/100</span> ${miniStars(starRatingFor(state.lastScore))}
    ${state.bestScore != null ? `<span class="small text-muted w-100">Best: ${state.bestScore}</span>` : ''}`;
}

/* ======================================================= the tools */
function buildPalette() {
  $('palette').innerHTML = PALETTE.map((c) => `
    <button class="swatch" style="--c:${c}" data-color="${c}" title="${c}" aria-label="Color ${c}"></button>`).join('');
  $('palette').addEventListener('click', (e) => {
    const btn = e.target.closest('.swatch');
    if (btn) setColor(btn.dataset.color);
  });
}

function setColor(color) {
  state.color = color.toLowerCase();
  fill.setColor(state.color);
  brush.setColor(state.color);
  $('currentColor').style.background = state.color;
  $('customColor').value = state.color;
  document.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('active', s.dataset.color === state.color));
  $('brushPreview').style.background = state.color;
  if (state.mode === 'eraser') setMode('brush');
}

const HINTS = {
  fill: 'Pick a color, then tap an area to fill it.',
  brush: 'Draw with your mouse or finger.',
  eraser: 'Rub over brush strokes to erase them.',
};

function setMode(mode) {
  state.mode = mode;
  brush.setMode(mode);
  fill.setEnabled(mode === 'fill');
  $('stage').className = `stage mode-${mode}`;
  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  $('modeHint').textContent = HINTS[mode];
}

function bindTools() {
  document.querySelectorAll('.mode-btn').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('customColor').addEventListener('input', (e) => setColor(e.target.value));
  $('brushSize').addEventListener('input', (e) => {
    const v = Number(e.target.value);
    brush.setWidth(v);
    $('brushSizeValue').textContent = v;
    $('brushPreview').style.width = `${Math.max(6, v)}px`;
    $('brushPreview').style.height = `${Math.max(6, v)}px`;
  });
  $('brushSize').dispatchEvent(new Event('input'));
  $('undoBtn').addEventListener('click', () => { if (undoStack.undo()) scheduleSave(); });
  $('redoBtn').addEventListener('click', () => { if (undoStack.redo()) scheduleSave(); });
  $('clearBtn').addEventListener('click', clearArtwork);
  $('resetBtn').addEventListener('click', () => resetForNextArtist());
  $('saveBtn').addEventListener('click', () => saveToGallery());
  $('downloadBtn').addEventListener('click', downloadPicture);
  $('submitBtn').addEventListener('click', submitArtwork);

  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) { e.preventDefault(); if (undoStack.undo()) scheduleSave(); }
    if (key === 'y' || (key === 'z' && e.shiftKey)) { e.preventDefault(); if (undoStack.redo()) scheduleSave(); }
  });
  window.addEventListener('beforeunload', () => {
    clearTimeout(saveTimer);
    try {
      const old = store.getProgress(page.id) || {};
      store.saveProgress(page.id, { ...old, ...currentWork(), lastScore: state.lastScore, bestScore: state.bestScore });
    } catch { /* storage full: nothing else we can do here */ }
  });
}

function startTimer() {
  const show = () => {
    const s = Math.floor(state.seconds);
    $('timer').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  show();
  setInterval(() => {
    if (document.visibilityState === 'visible') { state.seconds += 1; show(); }
  }, 1000);
}
