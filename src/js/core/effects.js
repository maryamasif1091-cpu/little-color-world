/**
 * effects.js
 * Two small 3D effects used all over the website (no extra library needed):
 *  - [data-reveal] : elements rise up in 3D when they scroll into view
 *  - [data-tilt]   : cards tilt toward the mouse with a soft shine
 * Call refreshEffects(container) after adding new cards to the page.
 */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
let observer;

function getObserver() {
  if (!observer) {
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  }
  return observer;
}

function bindTilt(el) {
  if (el.dataset.tiltBound) return;
  el.dataset.tiltBound = '1';
  const max = Number(el.dataset.tilt) || 8;
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.classList.add('tilting');
    el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) translateY(-4px)`;
    el.style.setProperty('--gx', `${px * 100}%`);
    el.style.setProperty('--gy', `${py * 100}%`);
  });
  el.addEventListener('pointerleave', () => {
    el.classList.remove('tilting');
    el.style.transform = '';
  });
}

export function refreshEffects(root = document) {
  root.querySelectorAll('[data-reveal]:not(.is-visible)').forEach((el, i) => {
    if (reduceMotion) { el.classList.add('is-visible'); return; }
    if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', `${Math.min(i, 8) * 0.06}s`);
    getObserver().observe(el);
  });
  if (finePointer && !reduceMotion) root.querySelectorAll('[data-tilt]').forEach(bindTilt);
}

export function initEffects() {
  refreshEffects(document);
}
