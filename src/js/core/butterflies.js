/**
 * butterflies.js
 * Small pastel butterflies that fly slowly behind the content of every page.
 * Each butterfly has two 3D wings that flap (CSS) and wanders on a smooth,
 * random path (JavaScript + requestAnimationFrame).
 */

const COLORS = [
  ['#ffd1e6', '#ff8fc1'], // pink
  ['#e6dbff', '#a988ee'], // lilac
  ['#d7ecff', '#6cbcf0'], // sky
  ['#d6f5e6', '#5fcf9f'], // mint
  ['#fff0c2', '#ffbf47'], // yellow
  ['#ffe2d1', '#ff9f6e'], // peach
];

function wingSvg(light, dark, id) {
  return `
  <svg viewBox="0 0 50 100" aria-hidden="true">
    <defs>
      <radialGradient id="g${id}" cx="85%" cy="45%" r="90%">
        <stop offset="0%" stop-color="${light}"/>
        <stop offset="65%" stop-color="${dark}"/>
        <stop offset="100%" stop-color="${dark}" stop-opacity=".9"/>
      </radialGradient>
    </defs>
    <path d="M50,46 C40,10 12,0 4,14 C-2,26 8,44 50,52 Z" fill="url(#g${id})" stroke="rgba(70,45,120,.45)" stroke-width="1.6"/>
    <path d="M50,54 C22,56 6,70 12,86 C18,98 38,92 50,62 Z" fill="url(#g${id})" stroke="rgba(70,45,120,.45)" stroke-width="1.6"/>
    <circle cx="16" cy="20" r="4" fill="rgba(255,255,255,.85)"/>
    <circle cx="22" cy="80" r="3" fill="rgba(255,255,255,.8)"/>
    <path d="M48,48 C36,34 24,24 12,18 M48,56 C38,64 28,72 20,82" stroke="rgba(70,45,120,.25)" stroke-width="1.2" fill="none"/>
  </svg>`;
}

let started = false;

export function startButterflies() {
  if (started || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  started = true;

  const layer = document.createElement('div');
  layer.className = 'butterfly-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.prepend(layer);

  const count = window.innerWidth < 700 ? 4 : 7;
  const flies = [];
  for (let i = 0; i < count; i += 1) {
    const [light, dark] = COLORS[i % COLORS.length];
    const size = 26 + Math.random() * 16;
    const el = document.createElement('div');
    el.className = 'bfly';
    el.style.setProperty('--s', `${size}px`);
    el.style.setProperty('--flap', `${0.16 + Math.random() * 0.1}s`);
    el.innerHTML = `<div class="bfly-inner">
        <div class="wing left">${wingSvg(light, dark, `${i}a`)}</div>
        <div class="wing right">${wingSvg(light, dark, `${i}b`)}</div>
        <div class="body"></div>
      </div>`;
    // the right wing reuses the left drawing, mirrored
    el.querySelector('.wing.right svg').style.transform = 'scaleX(-1)';
    layer.appendChild(el);
    flies.push({
      el,
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      angle: Math.random() * Math.PI * 2,
      speed: 0.35 + Math.random() * 0.35,
      seed: Math.random() * 1000,
      size,
    });
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last) / 16.7;
    last = now;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const t = now / 1000;
    flies.forEach((f) => {
      // gentle, natural wandering
      f.angle += (Math.sin(t * 0.7 + f.seed) * 0.022 + Math.sin(t * 1.9 + f.seed * 2) * 0.012) * dt;
      // turn back softly when close to the screen edges
      const margin = 60;
      const toCenter = Math.atan2(h / 2 - f.y, w / 2 - f.x);
      if (f.x < margin || f.x > w - margin || f.y < margin || f.y > h - margin) {
        const diff = Math.atan2(Math.sin(toCenter - f.angle), Math.cos(toCenter - f.angle));
        f.angle += diff * 0.04 * dt;
      }
      const flutter = 0.75 + Math.abs(Math.sin(t * 9 + f.seed)) * 0.5;
      f.x += Math.cos(f.angle) * f.speed * flutter * dt;
      f.y += Math.sin(f.angle) * f.speed * flutter * dt + Math.sin(t * 6 + f.seed) * 0.25 * dt;
      const heading = (f.angle * 180) / Math.PI + 90;
      f.el.style.transform = `translate3d(${f.x - f.size / 2}px, ${f.y - f.size / 2}px, 0) rotate(${heading}deg)`;
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
