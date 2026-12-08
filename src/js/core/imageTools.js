/**
 * imageTools.js
 * Small helpers for working with pictures:
 * loading images, turning an SVG into an image, and converting any
 * picture (from a website or upload) into clean black-and-white line art.
 */

export const ART_SIZE = 600; // every coloring page is worked on as a 600 x 600 square

export function loadImage(src, crossOrigin = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image could not be loaded'));
    img.src = src;
  });
}

export function createCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Draws an <svg> DOM node into an Image object (so it can be painted on a canvas). */
export async function svgNodeToImage(svgNode, size = ART_SIZE) {
  const clone = svgNode.cloneNode(true);
  clone.setAttribute('width', size);
  clone.setAttribute('height', size);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const text = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  try {
    return await loadImage(url);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * Converts any picture into a 600x600 black & white coloring page.
 * threshold: pixels darker than this become black lines (0-255).
 * thicken: makes lines 1px thicker so paint does not leak through small gaps.
 * Returns a PNG data URL.
 */
export function toLineArt(img, { threshold = 170, thicken = true } = {}) {
  const size = ART_SIZE;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);

  const margin = 16;
  const scale = Math.min((size - margin * 2) / img.width, (size - margin * 2) / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);

  const data = ctx.getImageData(0, 0, size, size);
  const px = data.data;
  let wall = new Uint8Array(size * size);
  for (let i = 0, p = 0; i < px.length; i += 4, p += 1) {
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    wall[p] = lum < threshold ? 1 : 0;
  }
  if (thicken) wall = dilate(wall, size);
  for (let p = 0, i = 0; p < wall.length; p += 1, i += 4) {
    const v = wall[p] ? 25 : 255;
    px[i] = v; px[i + 1] = v; px[i + 2] = v; px[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL('image/png');
}

/** Grows black pixels by one pixel in every direction. */
export function dilate(mask, size) {
  const out = new Uint8Array(mask);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!mask[y * size + x]) continue;
      if (x > 0) out[y * size + x - 1] = 1;
      if (x < size - 1) out[y * size + x + 1] = 1;
      if (y > 0) out[(y - 1) * size + x] = 1;
      if (y < size - 1) out[(y + 1) * size + x] = 1;
    }
  }
  return out;
}

/** Reads an image as a "wall" mask: 1 = black line, 0 = paper. */
export function wallMaskFromImage(img, size, threshold = 128) {
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  const px = ctx.getImageData(0, 0, size, size).data;
  const mask = new Uint8Array(size * size);
  for (let i = 0, p = 0; p < mask.length; i += 4, p += 1) {
    const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    mask[p] = lum < threshold ? 1 : 0;
  }
  return mask;
}

/** Turns "#ff8800" into a 32-bit pixel value (canvas memory order: ABGR). */
export function hexToPixel(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export function pixelToHex(v) {
  const r = v & 255;
  const g = (v >> 8) & 255;
  const b = (v >> 16) & 255;
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}
