/**
 * common.js
 * Loaded by every page: Bootstrap, icons, the website stylesheet, the navbar
 * (with the light/dark switch), the one-line footer, smooth page transitions,
 * the flying butterflies and the 3D card effects.
 */
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'bootstrap';
import '../../styles/main.css';
import { startButterflies } from './butterflies.js';
import { initEffects } from './effects.js';

const BASE = import.meta.env.BASE_URL;
const THEME_KEY = 'lcw_theme';

const LINKS = [
  { id: 'home', href: 'index.html', label: 'Home' },
  { id: 'library', href: 'library.html', label: 'Coloring Books' },
  { id: 'add', href: 'add-pages.html', label: 'Add Pages' },
  { id: 'gallery', href: 'gallery.html', label: 'My Gallery' },
];

/* ---------------------------------------------------------------- theme */
export function getTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.bsTheme = theme; // Bootstrap components follow too
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
  document.querySelectorAll('.theme-toggle').forEach((b) => {
    b.setAttribute('aria-pressed', String(theme === 'dark'));
    b.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  });
}

/* --------------------------------------------------------- navbar/footer */
function renderNavbar(active) {
  const nav = document.getElementById('app-nav');
  if (!nav) return;
  nav.innerHTML = `
  <nav class="navbar navbar-expand-md lcw-navbar sticky-top">
    <div class="container">
      <a class="navbar-brand d-flex align-items-center gap-2" href="index.html">
        <img src="${BASE}logo.svg" alt="" width="42" height="42">
        <span class="brand-text">Little <b>Color</b> World</span>
      </a>
      <div class="d-flex align-items-center gap-2 order-md-last ms-auto ms-md-3">
        <button class="theme-toggle" type="button" aria-label="Dark mode"><span class="knob"></span></button>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav"
          aria-controls="mainNav" aria-expanded="false" aria-label="Open menu">
          <span class="navbar-toggler-icon"></span>
        </button>
      </div>
      <div class="collapse navbar-collapse" id="mainNav">
        <ul class="navbar-nav ms-auto gap-md-1 pt-2 pt-md-0">
          ${LINKS.map((l) => `
            <li class="nav-item">
              <a class="nav-link ${l.id === active ? 'active' : ''}" href="${l.href}"
                 ${l.id === active ? 'aria-current="page"' : ''}>${l.label}</a>
            </li>`).join('')}
        </ul>
      </div>
    </div>
  </nav>`;
  nav.querySelector('.theme-toggle').addEventListener('click', () => setTheme(getTheme() === 'dark' ? 'light' : 'dark'));
  setTheme(getTheme());
}

function renderFooter(active) {
  const footer = document.getElementById('app-footer');
  if (!footer) return;
  footer.innerHTML = `
  <footer class="lcw-footer">
    <div class="container footer-row">
      <a class="footer-brand" href="index.html">
        <img src="${BASE}logo.svg" alt="" width="36" height="36">
        <span><b>Little Color World</b><small>Color, create and learn</small></span>
      </a>
      <nav class="footer-links" aria-label="Footer">
        ${LINKS.map((l) => `<a href="${l.href}" class="${l.id === active ? 'active' : ''}">${l.label}</a>`).join('')}
      </nav>
      <span class="footer-copy">&copy; ${new Date().getFullYear()}</span>
    </div>
  </footer>`;
}

/* ------------------------------------------------------ page transitions */
function setupPageTransitions() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/\.html$|\/$/.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search) { e.preventDefault(); return; }
    e.preventDefault();
    document.body.classList.add('is-leaving');
    setTimeout(() => { location.href = url.href; }, 220);
  });
  // coming back with the browser "Back" button shows the page again
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) document.body.classList.remove('is-leaving');
  });
}

/** Smoothly fades to another page (used by scripts, e.g. after a popup). */
export function goTo(href) {
  document.body.classList.add('is-leaving');
  setTimeout(() => { location.href = href; }, 220);
}

export function initPage(active) {
  renderNavbar(active);
  renderFooter(active);
  setupPageTransitions();
  startButterflies();
  initEffects();
  // all styles are loaded now -> show the page with a soft fade
  requestAnimationFrame(() => document.body.classList.add('is-ready'));
}

/* --------------------------------------------------------------- helpers */
/** Escapes text before it is put inside HTML (titles typed by users). */
export function esc(text = '') {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

export function starRatingFor(score) {
  if (score >= 90) return 5;
  if (score >= 75) return 4;
  if (score >= 50) return 3;
  if (score >= 25) return 2;
  return 1;
}

export function miniStars(count, max = 5) {
  let html = '<span class="mini-stars" aria-label="' + count + ' of ' + max + ' stars">';
  for (let i = 1; i <= max; i += 1) html += `<i class="bi bi-star-fill ${i <= count ? '' : 'off'}"></i>`;
  return `${html}</span>`;
}

export function formatDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Shared SweetAlert2 look so every popup matches the website. */
export const swalTheme = {
  customClass: {
    popup: 'lcw-swal',
    confirmButton: 'btn btn-main',
    denyButton: 'btn btn-soft',
    cancelButton: 'btn btn-soft',
  },
  buttonsStyling: false,
};
