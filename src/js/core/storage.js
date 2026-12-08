/**
 * storage.js
 * Every LocalStorage read/write of the website goes through this file.
 * Big data (pictures, brush strokes) is stored under its own key so one
 * save never has to rewrite everything.
 */

const PREFIX = 'lcw_';
const KEYS = {
  favorites: `${PREFIX}favorite_pages`,       // array of page ids
  galleryIndex: `${PREFIX}gallery`,           // array of gallery items (with small image)
  galleryState: (id) => `${PREFIX}gallery_state_${id}`, // full coloring state of a gallery item
  progress: (pageId) => `${PREFIX}progress_${pageId}`,  // unfinished work for each page
  importedIndex: `${PREFIX}imported_pages`,   // list of pages added from websites / uploads
  importedImage: (id) => `${PREFIX}imported_img_${id}`, // the line-art image of an added page
};

/** Thrown when the browser storage is full. */
export class StorageFullError extends Error {}

function read(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    throw new StorageFullError(
      'Your browser storage is full. Delete some artworks from My Gallery and try again.',
      { cause: err },
    );
  }
}

function remove(key) {
  localStorage.removeItem(key);
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/* ------------------------------------------------------------ favorites */
export function getFavorites() {
  return read(KEYS.favorites, []);
}
export function isFavorite(pageId) {
  return getFavorites().includes(pageId);
}
export function toggleFavorite(pageId) {
  const favs = getFavorites();
  const next = favs.includes(pageId) ? favs.filter((id) => id !== pageId) : [...favs, pageId];
  write(KEYS.favorites, next);
  return next.includes(pageId);
}

/* ------------------------------------------------------------- progress */
// progress = { fill, brush, stats, seconds, thumb, lastScore, bestScore, updatedAt }
export function getProgress(pageId) {
  return read(KEYS.progress(pageId));
}
export function saveProgress(pageId, data) {
  write(KEYS.progress(pageId), { ...data, updatedAt: Date.now() });
}
/** Resets a picture so the next child gets a fresh, uncolored page. */
export function clearProgress(pageId) {
  remove(KEYS.progress(pageId));
}
export function clearAllProgress() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(`${PREFIX}progress_`))
    .forEach((k) => localStorage.removeItem(k));
}

/* -------------------------------------------------------------- gallery */
// gallery item = { id, pageId, title, category, image, score, stars, favorite, createdAt, updatedAt }
export function getGallery() {
  return read(KEYS.galleryIndex, []);
}
export function getGalleryItem(id) {
  return getGallery().find((g) => g.id === id) || null;
}
export function getGalleryState(id) {
  return read(KEYS.galleryState(id));
}
export function saveGalleryItem(item, state) {
  const list = getGallery();
  const now = Date.now();
  const existing = list.findIndex((g) => g.id === item.id);
  const record = { favorite: false, createdAt: now, ...item, updatedAt: now };
  if (existing >= 0) list[existing] = { ...list[existing], ...record, createdAt: list[existing].createdAt };
  else list.unshift(record);
  if (state) write(KEYS.galleryState(record.id), state);
  write(KEYS.galleryIndex, list);
  return record;
}
export function updateGalleryItem(id, patch) {
  const list = getGallery().map((g) => (g.id === id ? { ...g, ...patch } : g));
  write(KEYS.galleryIndex, list);
}
export function deleteGalleryItem(id) {
  write(KEYS.galleryIndex, getGallery().filter((g) => g.id !== id));
  remove(KEYS.galleryState(id));
}

/* ------------------------------------------------------- imported pages */
// imported page = { id, title, category, source, createdAt }
export function getImportedPages() {
  return read(KEYS.importedIndex, []);
}
export function getImportedImage(id) {
  return read(KEYS.importedImage(id));
}
export function addImportedPage(page, imageDataUrl) {
  write(KEYS.importedImage(page.id), imageDataUrl);
  try {
    write(KEYS.importedIndex, [{ ...page, createdAt: Date.now() }, ...getImportedPages()]);
  } catch (err) {
    remove(KEYS.importedImage(page.id));
    throw err;
  }
}
export function deleteImportedPage(id) {
  write(KEYS.importedIndex, getImportedPages().filter((p) => p.id !== id));
  remove(KEYS.importedImage(id));
  clearProgress(id);
  write(KEYS.favorites, getFavorites().filter((f) => f !== id));
}

/** Rough size of everything this website keeps in LocalStorage (in KB). */
export function storageUsedKB() {
  let total = 0;
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => { total += (localStorage.getItem(k) || '').length * 2; });
  return Math.round(total / 1024);
}
