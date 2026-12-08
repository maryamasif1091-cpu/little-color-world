/**
 * evaluationPopup.js
 * Shows the evaluation result in a clean SweetAlert2 popup on the same page:
 * score ring, star rating, performance message, the four scores, one thing
 * done well and one tip. Resolves with: 'again' | 'save' | 'reset'
 */
import Swal from 'sweetalert2';
import { WEIGHTS } from './evaluator.js';

const TILES = [
  ['completion', 'Completion', '#ff8fc1'],
  ['variety', 'Colors', '#b49bf2'],
  ['effort', 'Effort', '#ffc857'],
  ['neatness', 'Neatness', '#5fcf9f'],
];

const STAR = (on, i) => `
  <svg viewBox="0 0 24 24" style="animation-delay:${0.15 + i * 0.1}s" aria-hidden="true">
    <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"
      fill="${on ? '#ffc23d' : 'var(--surface-2)'}" stroke="${on ? '#f0a92e' : 'var(--border)'}" stroke-width="1.2" stroke-linejoin="round"/>
  </svg>`;

/** Falling 3D paper confetti for great scores. */
function confetti() {
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  const colors = ['#ff8fc1', '#b49bf2', '#ffd166', '#5fcf9f', '#6cbcf0', '#ffb38a'];
  for (let i = 0; i < 60; i += 1) {
    const piece = document.createElement('i');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.7}s`;
    piece.style.setProperty('--dx', `${(Math.random() - 0.5) * 240}px`);
    piece.style.setProperty('--r', `${360 + Math.random() * 720}deg`);
    if (i % 3 === 0) piece.style.borderRadius = '50%';
    layer.appendChild(piece);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 4000);
}

export async function showEvaluationPopup(result) {
  const { total, scores, stars, message, positives, suggestions } = result;
  const R = 62;
  const C = 2 * Math.PI * R;
  const html = `
    <div class="ev">
      <div class="ev-ring">
        <svg viewBox="0 0 150 150" aria-hidden="true">
          <defs><linearGradient id="evGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#ff9cc9"/><stop offset="1" stop-color="#b48cf2"/></linearGradient></defs>
          <circle class="track" cx="75" cy="75" r="${R}" fill="none" stroke-width="12"/>
          <circle class="bar" id="evBar" cx="75" cy="75" r="${R}" fill="none" stroke="url(#evGrad)" stroke-width="12"
            stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}"/>
        </svg>
        <div class="ev-num"><b id="evCount">0</b><small>out of 100</small></div>
      </div>
      <div class="ev-stars" aria-label="${stars} out of 5 stars">${[0, 1, 2, 3, 4].map((i) => STAR(i < stars, i)).join('')}</div>
      <h3 class="ev-title">${message.title}</h3>
      <div class="ev-grid">
        ${TILES.map(([key, label, color]) => `
          <div class="ev-tile">
            <span>${label}</span>
            <b>${scores[key]}<small> / ${WEIGHTS[key]}</small></b>
            <div class="ev-meter"><div data-w="${(scores[key] / WEIGHTS[key]) * 100}" style="background:${color}"></div></div>
          </div>`).join('')}
      </div>
      <div class="ev-notes">
        <div class="ev-note good"><b>Great</b>${positives[0]}</div>
        <div class="ev-note tip"><b>Tip</b>${suggestions[0]}</div>
      </div>
    </div>`;

  if (total >= 75) confetti();

  const res = await Swal.fire({
    html,
    width: 520,
    showDenyButton: true,
    showCancelButton: true,
    confirmButtonText: 'Color Again',
    denyButtonText: 'Save',
    cancelButtonText: 'New Artist',
    customClass: {
      popup: 'lcw-swal',
      confirmButton: 'btn btn-main',
      denyButton: 'btn btn-soft',
      cancelButton: 'btn btn-soft',
    },
    buttonsStyling: false,
    didOpen: (popup) => {
      requestAnimationFrame(() => {
        popup.querySelector('#evBar').style.strokeDashoffset = String(C * (1 - total / 100));
        popup.querySelectorAll('.ev-meter div').forEach((d) => { d.style.width = `${d.dataset.w}%`; });
      });
      const el = popup.querySelector('#evCount');
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / 1100);
        el.textContent = Math.round(total * (1 - (1 - t) ** 3));
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
  });
  if (res.isDenied) return 'save';
  if (res.isDismissed && res.dismiss === Swal.DismissReason.cancel) return 'reset';
  return 'again';
}
