/**
 * rasterFillLayer.js
 * Click-to-Fill coloring for pages that children added from websites or uploads.
 * These pages are images (not SVG), so a "bucket fill" (flood fill) is used:
 * it spreads the color until it reaches the black lines.
 */
import {
  ART_SIZE, loadImage, createCanvas, wallMaskFromImage, hexToPixel, pixelToHex,
} from '../core/imageTools.js';
import { floodFill, nearestOpenPixel, labelRegions } from './regionMap.js';

const WHITE_PIXEL = 0xffffffff;

export class RasterFillLayer {
  constructor(lineArtSrc) {
    this.lineArtSrc = lineArtSrc;
    this.size = ART_SIZE;
    this.color = '#ff6fa8';
    this.enabled = true;
    this.onAction = () => {};
  }

  async mount(baseContainer, linesContainer) {
    this.lineArt = await loadImage(this.lineArtSrc);
    this.walls = wallMaskFromImage(this.lineArt, this.size, 128);

    this.canvas = createCanvas(this.size);
    this.canvas.className = 'fill-canvas';
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.ctx.fillStyle = '#fff';
    this.ctx.fillRect(0, 0, this.size, this.size);
    this.imageData = this.ctx.getImageData(0, 0, this.size, this.size);
    this.pixels = new Uint32Array(this.imageData.data.buffer);
    baseContainer.appendChild(this.canvas);

    const overlay = new Image();
    overlay.src = this.lineArtSrc;
    overlay.alt = '';
    overlay.className = 'lineart-overlay'; // CSS "multiply" makes the white parts see-through
    linesContainer.appendChild(overlay);

    this.canvas.addEventListener('click', (e) => this.handleClick(e));
  }

  setColor(color) { this.color = color; }

  setEnabled(on) { this.enabled = on; }

  handleClick(event) {
    if (!this.enabled) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * this.size);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * this.size);
    const open = nearestOpenPixel(this.walls, this.size, x, y);
    if (!open) return;

    const color = hexToPixel(this.color);
    if (this.pixels[open[1] * this.size + open[0]] === color) return;
    const { indices, previous } = floodFill(this.walls, this.pixels, this.size, open[0], open[1], color);
    if (!indices.length) return;
    this.flush();
    this.onAction({
      kind: 'fill',
      undo: () => { indices.forEach((p, i) => { this.pixels[p] = previous[i]; }); this.flush(); },
      redo: () => { indices.forEach((p) => { this.pixels[p] = color; }); this.flush(); },
    });
  }

  flush() { this.ctx.putImageData(this.imageData, 0, 0); }

  /* ---------- saving / loading ---------- */
  getState() {
    return { type: 'image', fillImage: this.isEmpty() ? null : this.canvas.toDataURL('image/png') };
  }

  async setState(state) {
    this.ctx.fillStyle = '#fff';
    this.ctx.fillRect(0, 0, this.size, this.size);
    if (state?.fillImage) this.ctx.drawImage(await loadImage(state.fillImage), 0, 0, this.size, this.size);
    this.imageData = this.ctx.getImageData(0, 0, this.size, this.size);
    this.pixels = new Uint32Array(this.imageData.data.buffer);
  }

  snapshot() { return this.pixels.slice(); }

  restore(snap) { this.pixels.set(snap); this.flush(); }

  clearAll() { this.pixels.fill(WHITE_PIXEL); this.flush(); }

  isEmpty() {
    for (let p = 0; p < this.pixels.length; p += 1) if (this.pixels[p] !== WHITE_PIXEL) return false;
    return true;
  }

  /** Colors that cover at least a small area of the picture. */
  colorsUsed() {
    const counts = new Map();
    for (let p = 0; p < this.pixels.length; p += 1) {
      const v = this.pixels[p];
      if (v !== WHITE_PIXEL) counts.set(v, (counts.get(v) || 0) + 1);
    }
    return new Set([...counts].filter(([, n]) => n > 150).map(([v]) => pixelToHex(v)));
  }

  /* ---------- drawing into an image ---------- */
  async drawBase(ctx, size) { ctx.drawImage(this.canvas, 0, 0, size, size); }

  async drawLines(ctx, size) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.lineArt, 0, 0, size, size);
    ctx.restore();
  }

  async buildRegionMap(size) {
    const walls = wallMaskFromImage(this.lineArt, size, 160);
    return labelRegions(walls, size, Math.max(8, Math.round(size * size * 0.00015)));
  }

  /** 1 for every pixel that already has paint on it. */
  fillMask(map) {
    const c = createCanvas(map.size);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(this.canvas, 0, 0, map.size, map.size);
    const px = ctx.getImageData(0, 0, map.size, map.size).data;
    const mask = new Uint8Array(map.size * map.size);
    for (let p = 0, i = 0; p < mask.length; p += 1, i += 4) {
      if (px[i] < 245 || px[i + 1] < 245 || px[i + 2] < 245) mask[p] = 1;
    }
    return mask;
  }
}
