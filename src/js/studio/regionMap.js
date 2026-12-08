/**
 * regionMap.js
 * Pure functions (no browser needed) used by the evaluation and the bucket fill.
 *
 * A "region map" is an array with one number per pixel:
 *   0  = black outline (or outside the picture)
 *   1+ = the number of the enclosed area (region) this pixel belongs to
 */

/**
 * Bucket fill for imported pictures.
 * walls: Uint8Array (1 = black line). pixels: Uint32Array of the fill canvas.
 * Fills the enclosed area around (x, y) with `color` and also paints the
 * line pixels touching it, so no white gaps are left next to the outlines.
 * Returns { indices, previous } so the fill can be undone.
 */
export function floodFill(walls, pixels, size, x, y, color) {
  const start = y * size + x;
  if (walls[start]) return { indices: new Int32Array(0), previous: new Uint32Array(0) };

  const seen = new Uint8Array(size * size);
  const stack = [start];
  const changed = [];
  seen[start] = 1;

  while (stack.length) {
    const p = stack.pop();
    changed.push(p);
    const px = p % size;
    const py = (p - px) / size;
    const neighbours = [
      px > 0 ? p - 1 : -1,
      px < size - 1 ? p + 1 : -1,
      py > 0 ? p - size : -1,
      py < size - 1 ? p + size : -1,
    ];
    for (const n of neighbours) {
      if (n < 0 || seen[n]) continue;
      seen[n] = 1;
      if (walls[n]) changed.push(n); // paint the edge of the outline, but do not go through it
      else stack.push(n);
    }
  }

  const indices = Int32Array.from(changed);
  const previous = new Uint32Array(indices.length);
  for (let i = 0; i < indices.length; i += 1) {
    previous[i] = pixels[indices[i]];
    pixels[indices[i]] = color;
  }
  return { indices, previous };
}

/** Finds the nearest pixel that is not a black line (children often click right on a line). */
export function nearestOpenPixel(walls, size, x, y, radius = 5) {
  if (!walls[y * size + x]) return [x, y];
  for (let r = 1; r <= radius; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < size && ny < size && !walls[ny * size + nx]) return [nx, ny];
      }
    }
  }
  return null;
}

/**
 * Labels every enclosed white area of a black & white picture (connected components).
 * Areas smaller than minSize pixels are ignored (label 0).
 */
export function labelRegions(walls, size, minSize = 12) {
  const labels = new Int32Array(size * size);
  const sizes = [0];
  let next = 1;
  const stack = [];
  for (let start = 0; start < labels.length; start += 1) {
    if (walls[start] || labels[start]) continue;
    const members = [];
    labels[start] = next;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop();
      members.push(p);
      const x = p % size;
      if (x > 0 && !walls[p - 1] && !labels[p - 1]) { labels[p - 1] = next; stack.push(p - 1); }
      if (x < size - 1 && !walls[p + 1] && !labels[p + 1]) { labels[p + 1] = next; stack.push(p + 1); }
      if (p >= size && !walls[p - size] && !labels[p - size]) { labels[p - size] = next; stack.push(p - size); }
      if (p < labels.length - size && !walls[p + size] && !labels[p + size]) { labels[p + size] = next; stack.push(p + size); }
    }
    if (members.length < minSize) {
      members.forEach((m) => { labels[m] = -1; }); // too tiny, mark as done but ignored
    } else {
      sizes.push(members.length);
      next += 1;
    }
  }
  for (let p = 0; p < labels.length; p += 1) if (labels[p] < 0) labels[p] = 0;
  return { labels, sizes, count: next - 1, size };
}

/** Counts pixels per label. */
export function countSizes(labels, count) {
  const sizes = new Array(count + 1).fill(0);
  for (let p = 0; p < labels.length; p += 1) if (labels[p]) sizes[labels[p]] += 1;
  return sizes;
}
