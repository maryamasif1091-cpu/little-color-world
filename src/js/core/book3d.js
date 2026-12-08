/**
 * book3d.js
 * The 3D coloring book on the home page (pure CSS 3D + JavaScript).
 * When the hero section comes into view the cover opens and the pages turn
 * one by one. Each page is a coloring page on the front; once it turns, its
 * back shows the same picture fully colored, like magic. Then the book
 * closes and starts again. It moves slightly with the mouse for a 3D feel.
 */

const PAGE_TIME = 1350;  // must match the .leaf transition in main.css
const COLORS = ['#e3f3ff', '#ffd1e6', '#fff0b3', '#c9f2d9', '#e3d4ff', '#ffcf9e', '#ff9ec4',
  '#9fd8ff', '#b8e994', '#f7b7d2', '#ffe08a', '#c3a3f5', '#9be3c3', '#ffb38a'];

/** Loads an SVG coloring page and paints every area with a friendly color. */
async function coloredVersion(src) {
  const text = await (await fetch(src)).text();
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.documentElement;
  svg.querySelectorAll('style').forEach((n) => n.remove());
  const ink = { stroke: '#222', 'stroke-width': '4', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  svg.querySelectorAll('.r').forEach((el, i) => {
    Object.entries(ink).forEach(([k, v]) => el.setAttribute(k, v));
    el.setAttribute('fill', COLORS[i % COLORS.length]);
  });
  svg.querySelectorAll('.l').forEach((el) => {
    Object.entries(ink).forEach(([k, v]) => el.setAttribute(k, v));
    el.setAttribute('fill', 'none');
  });
  svg.querySelectorAll('.k').forEach((el) => { el.setAttribute('fill', '#222'); el.setAttribute('stroke', '#222'); });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
}

export async function createBook(stage, pages, { logo, title = 'Little Color World', subtitle = 'Coloring Book' } = {}) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colored = await Promise.all(pages.map((p) => coloredVersion(p.src).catch(() => p.src)));
  const last = pages[pages.length - 1];
  const turning = pages.slice(0, -1);

  // leaf 0 = cover, then one leaf per turning page
  const leaves = [
    `<div class="face front cover"><span class="dots"></span><img src="${logo}" alt=""><h3>${title}</h3><p>${subtitle}</p></div>
     <div class="face back inside-cover"><div class="pattern">This book belongs to a little artist</div></div>`,
    ...turning.map((p, i) => `
     <div class="face front"><img src="${p.src}" alt=""><span class="caption">${p.title}</span><span class="page-no">${i * 2 + 1}</span></div>
     <div class="face back"><img src="${colored[i]}" alt=""><span class="caption">${p.title}</span><span class="page-no">${i * 2 + 2}</span></div>`),
  ];

  stage.innerHTML = `
    <div class="book-tilt">
      <div class="book">
        <div class="book-shadow"></div>
        <div class="book-back"></div>
        <div class="book-block"><div class="face front"><img src="${last.src}" alt=""><span class="caption">${last.title}</span></div></div>
        ${leaves.map((html, i) => `<div class="leaf" data-i="${i}">${html}</div>`).join('')}
      </div>
    </div>`;

  const book = stage.querySelector('.book');
  const leafEls = [...stage.querySelectorAll('.leaf')];
  const n = leafEls.length;
  const stack = () => leafEls.forEach((leaf, i) => {
    if (leaf.classList.contains('turning')) return;
    leaf.style.zIndex = leaf.classList.contains('flipped') ? String(i + 1) : String(n - i + n);
  });
  stack();

  function turn(i, forward) {
    const leaf = leafEls[i];
    leaf.classList.add('turning');
    leaf.style.zIndex = String(n * 3); // above everything while it moves
    leaf.classList.toggle('flipped', forward);
    setTimeout(() => { leaf.classList.remove('turning'); stack(); }, PAGE_TIME);
  }

  if (reduce) {
    book.classList.add('open');
    leafEls[0].classList.add('flipped');
    stack();
    return;
  }

  // ---- the opening / page-turning loop ----
  let flipped = 0;
  let timer = null;
  let running = false;
  const wait = (ms, fn) => { timer = setTimeout(fn, ms); };

  function step() {
    if (!running) return;
    if (flipped < n) {
      if (flipped === 0) book.classList.add('open');
      turn(flipped, true);
      flipped += 1;
      wait(flipped === 1 ? 1700 : 2300, step);
    } else {
      // close the book, page by page backwards, then start again
      wait(1600, () => {
        for (let i = n - 1; i >= 0; i -= 1) {
          setTimeout(() => turn(i, false), (n - 1 - i) * 230);
        }
        setTimeout(() => book.classList.remove('open'), (n - 1) * 230 + 300);
        flipped = 0;
        wait((n - 1) * 230 + PAGE_TIME + 1500, step);
      });
    }
  }

  const io = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !running) {
      running = true;
      wait(500, step);
    } else if (!entry.isIntersecting && running) {
      running = false;
      clearTimeout(timer);
    }
  }, { threshold: 0.35 });
  io.observe(stage);

  // gentle 3D follow of the mouse
  const tilt = stage.querySelector('.book-tilt');
  const area = stage.closest('section') || stage;
  area.addEventListener('pointermove', (e) => {
    const r = area.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    tilt.style.setProperty('--ry', `${x * 14}deg`);
    tilt.style.setProperty('--rx', `${-y * 10}deg`);
  });
  area.addEventListener('pointerleave', () => {
    tilt.style.setProperty('--ry', '0deg');
    tilt.style.setProperty('--rx', '0deg');
  });
}
