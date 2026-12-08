/**
 * brushLayer.js
 * Freehand Brush Coloring and the Eraser (uses Fabric.js).
 * The brush draws on a transparent canvas that sits above the click-to-fill layer.
 */
import { Canvas, PencilBrush } from 'fabric';
import { ART_SIZE, createCanvas } from '../core/imageTools.js';

const EXTRA_PROPS = ['lcwEraser', 'lcwColor', 'selectable', 'evented'];

export class BrushLayer {
  constructor(canvasElement) {
    this.size = ART_SIZE;
    this.canvas = new Canvas(canvasElement, {
      isDrawingMode: false,
      selection: false,
      renderOnAddRemove: true,
      freeDrawingCursor: 'crosshair',
    });
    this.canvas.setDimensions({ width: this.size, height: this.size });
    this.canvas.setDimensions({ width: '100%', height: '100%' }, { cssOnly: true });

    this.brush = new PencilBrush(this.canvas);
    this.canvas.freeDrawingBrush = this.brush;
    this.color = '#ff6fa8';
    this.width = 16;
    this.mode = 'fill';
    this.onAction = () => {};

    this.canvas.on('path:created', ({ path }) => this.handleNewPath(path));
    this.applyBrush();
  }

  /** mode: 'fill' (brush off), 'brush' or 'eraser' */
  setMode(mode) {
    this.mode = mode;
    this.canvas.isDrawingMode = mode === 'brush' || mode === 'eraser';
    this.applyBrush();
  }

  setColor(color) { this.color = color; this.applyBrush(); }

  setWidth(width) { this.width = width; this.applyBrush(); }

  applyBrush() {
    this.brush.width = this.width;
    // While erasing, the preview line is drawn in white; once finished it really erases.
    this.brush.color = this.mode === 'eraser' ? 'rgba(255,255,255,0.95)' : this.color;
  }

  handleNewPath(path) {
    path.set({ selectable: false, evented: false, objectCaching: false });
    if (this.mode === 'eraser') {
      path.set({ globalCompositeOperation: 'destination-out', stroke: '#000000' });
      path.lcwEraser = true;
    } else {
      path.lcwColor = this.color;
    }
    this.canvas.requestRenderAll();
    this.onAction({
      kind: path.lcwEraser ? 'erase' : 'stroke',
      undo: () => this.canvas.remove(path),
      redo: () => this.canvas.add(path),
    });
  }

  /* ---------- saving / loading ---------- */
  getState() {
    return this.canvas.getObjects().length ? this.canvas.toObject(EXTRA_PROPS) : null;
  }

  async setState(json) {
    this.canvas.clear();
    if (json) {
      await this.canvas.loadFromJSON(json);
      this.canvas.getObjects().forEach((o) => o.set({ selectable: false, evented: false }));
    }
    this.canvas.requestRenderAll();
  }

  snapshot() { return [...this.canvas.getObjects()]; }

  restore(objects) {
    this.canvas.remove(...this.canvas.getObjects());
    if (objects.length) this.canvas.add(...objects);
    this.canvas.requestRenderAll();
  }

  clearAll() {
    this.canvas.remove(...this.canvas.getObjects());
    this.canvas.requestRenderAll();
  }

  isEmpty() { return !this.canvas.getObjects().some((o) => !o.lcwEraser); }

  colorsUsed() {
    return new Set(this.canvas.getObjects()
      .filter((o) => !o.lcwEraser)
      .map((o) => String(o.lcwColor || o.stroke).toLowerCase()));
  }

  /* ---------- drawing into an image / evaluation helpers ---------- */
  drawOn(ctx, size) {
    this.canvas.renderAll();
    ctx.drawImage(this.canvas.getElement(), 0, 0, size, size);
  }

  /** 1 for every pixel that has brush paint on it. */
  coverageMask(size) {
    const c = createCanvas(size);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    this.drawOn(ctx, size);
    const px = ctx.getImageData(0, 0, size, size).data;
    const mask = new Uint8Array(size * size);
    for (let p = 0, i = 3; p < mask.length; p += 1, i += 4) if (px[i] > 60) mask[p] = 1;
    return mask;
  }

  /** The points of every brush stroke, in 600x600 picture coordinates. */
  strokePoints() {
    return this.canvas.getObjects().map((obj) => {
      const m = obj.calcTransformMatrix();
      const off = obj.pathOffset || { x: 0, y: 0 };
      const points = [];
      (obj.path || []).forEach((cmd) => {
        for (let i = 1; i + 1 < cmd.length; i += 2) {
          const x = cmd[i] - off.x;
          const y = cmd[i + 1] - off.y;
          points.push([m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
        }
      });
      return { eraser: !!obj.lcwEraser, points };
    });
  }
}
