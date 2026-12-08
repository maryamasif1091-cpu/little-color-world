/**
 * svgFillLayer.js
 * Click-to-Fill coloring for the built-in SVG coloring pages (uses SVG.js).
 *
 * Inside each SVG file:
 *   class="r"  -> an enclosed area that can be filled with color
 *   class="l"  -> an outline / detail line (never filled)
 *   class="k"  -> a small black detail (eyes, seeds...)
 */
import { SVG } from '@svgdotjs/svg.js';
import { svgNodeToImage, createCanvas } from '../core/imageTools.js';
import { countSizes } from './regionMap.js';

const WHITE = '#ffffff';
const INK = '#222222';

function styleRegion(el, fill) {
  el.setAttribute('fill', fill);
  el.setAttribute('stroke', INK);
  el.setAttribute('stroke-width', '4');
  el.setAttribute('stroke-linejoin', 'round');
  el.setAttribute('stroke-linecap', 'round');
}

/** Cleans the SVG file and creates the two layers: colorable base + outline overlay. */
export function prepareSvg(markup) {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) {
    throw new Error('This coloring page file is not a valid SVG.');
  }
  svg.querySelectorAll('style, script, title').forEach((n) => n.remove());
  if (!svg.getAttribute('viewBox')) {
    const w = parseFloat(svg.getAttribute('width')) || 600;
    const h = parseFloat(svg.getAttribute('height')) || 600;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }
  let index = 0;
  svg.querySelectorAll('.r').forEach((el) => {
    el.setAttribute('data-region', String(index));
    index += 1;
    styleRegion(el, WHITE);
  });
  svg.querySelectorAll('.l').forEach((el) => {
    el.setAttribute('fill', 'none');
    el.setAttribute('stroke', INK);
    el.setAttribute('stroke-width', el.getAttribute('stroke-width') || '4');
    el.setAttribute('stroke-linecap', 'round');
    el.setAttribute('stroke-linejoin', 'round');
  });
  svg.querySelectorAll('.k').forEach((el) => {
    el.setAttribute('fill', INK);
    el.setAttribute('stroke', INK);
    el.setAttribute('stroke-width', '2');
  });
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const base = document.importNode(svg, true);
  base.classList.add('art-svg');

  // Outline overlay: same drawing, but areas are transparent. It sits above the
  // brush layer so the black lines always stay visible.
  const lines = base.cloneNode(true);
  lines.classList.add('lines-svg');
  // Areas stay WHITE in the overlay so a shape still hides the lines of the shapes
  // behind it. The overlay is blended with "multiply": white = see-through,
  // black lines stay black. So only the lines you really see are drawn on top.
  lines.querySelectorAll('[data-region]').forEach((el) => {
    el.setAttribute('fill', '#ffffff');
    el.removeAttribute('data-region');
  });
  return { base, lines, regionCount: index };
}

export class SvgFillLayer {
  constructor(markup) {
    const { base, lines, regionCount } = prepareSvg(markup);
    this.baseNode = base;
    this.linesNode = lines;
    this.regionCount = regionCount;
    this.color = '#ff6fa8';
    this.enabled = true;
    this.onAction = () => {};
  }

  mount(baseContainer, linesContainer) {
    baseContainer.appendChild(this.baseNode);
    linesContainer.appendChild(this.linesNode);
    this.draw = SVG(this.baseNode); // SVG.js takes control of the drawing
    this.regions = [...this.draw.find('[data-region]')];
    this.regions.forEach((region) => {
      region.on('click', () => this.fillRegion(region));
    });
  }

  setColor(color) { this.color = color; }

  setEnabled(on) { this.enabled = on; }

  fillRegion(region) {
    if (!this.enabled) return;
    const before = (region.attr('fill') || WHITE).toLowerCase();
    const after = this.color.toLowerCase();
    if (before === after) return;
    region.fill(after);
    // little "flash" animation (opacity only, so rotated shapes never move)
    region.node.classList.remove('pop');
    void region.node.getBoundingClientRect();
    region.node.classList.add('pop');
    this.onAction({
      kind: 'fill',
      undo: () => region.fill(before),
      redo: () => region.fill(after),
    });
  }

  /* ---------- saving / loading ---------- */
  getState() {
    const fills = {};
    this.regions.forEach((r, i) => {
      const c = (r.attr('fill') || WHITE).toLowerCase();
      if (c !== WHITE) fills[i] = c;
    });
    return { type: 'svg', fills };
  }

  async setState(state) {
    const fills = state?.fills || {};
    this.regions.forEach((r, i) => r.fill(fills[i] || WHITE));
  }

  snapshot() { return this.getState(); }

  restore(snap) { this.setState(snap); }

  clearAll() { this.regions.forEach((r) => r.fill(WHITE)); }

  isEmpty() { return Object.keys(this.getState().fills).length === 0; }

  colorsUsed() { return new Set(Object.values(this.getState().fills)); }

  /* ---------- drawing into an image (download, gallery, evaluation) ---------- */
  async drawBase(ctx, size) {
    ctx.drawImage(await svgNodeToImage(this.baseNode, size), 0, 0, size, size);
  }

  async drawLines(ctx, size) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(await svgNodeToImage(this.linesNode, size), 0, 0, size, size);
    ctx.restore();
  }

  /**
   * Builds the region map used by the evaluation: every region is painted with
   * its own secret color, then pixels are read back to know which region they are in.
   */
  async buildRegionMap(size) {
    const idClone = this.baseNode.cloneNode(true);
    idClone.setAttribute('shape-rendering', 'crispEdges');
    idClone.querySelectorAll('.l, .k').forEach((n) => n.remove());
    idClone.querySelectorAll('[data-region]').forEach((el) => {
      const id = Number(el.getAttribute('data-region')) + 1;
      el.setAttribute('fill', `rgb(${id % 256},${Math.floor(id / 256)},200)`);
      el.setAttribute('stroke', 'none');
    });
    const canvas = createCanvas(size);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(await svgNodeToImage(idClone, size), 0, 0, size, size);
    const idPx = ctx.getImageData(0, 0, size, size).data;

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(await svgNodeToImage(this.linesNode, size), 0, 0, size, size);
    const linePx = ctx.getImageData(0, 0, size, size).data;

    const labels = new Int32Array(size * size);
    for (let p = 0, i = 0; p < labels.length; p += 1, i += 4) {
      const dark = linePx[i] + linePx[i + 1] + linePx[i + 2] < 300;
      if (linePx[i + 3] > 90 && dark) continue; // black outline pixel
      if (idPx[i + 3] < 250 || Math.abs(idPx[i + 2] - 200) > 3) continue;
      const id = idPx[i] + idPx[i + 1] * 256;
      if (id >= 1 && id <= this.regionCount) labels[p] = id;
    }
    return { labels, sizes: countSizes(labels, this.regionCount), count: this.regionCount, size };
  }

  /** 1 for every pixel that is inside a filled region. */
  fillMask(map) {
    const filled = new Set(Object.keys(this.getState().fills).map((i) => Number(i) + 1));
    const mask = new Uint8Array(map.labels.length);
    for (let p = 0; p < mask.length; p += 1) if (filled.has(map.labels[p])) mask[p] = 1;
    return mask;
  }
}
