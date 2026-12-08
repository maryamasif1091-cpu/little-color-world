/**
 * evaluator.js
 * Automatic artwork evaluation (pure JavaScript rules, no AI).
 *
 *   Coloring Completion  40 marks  -> how many enclosed parts of the picture are colored
 *   Color Variety        20 marks  -> how many different colors were used
 *   Coloring Effort      20 marks  -> number of fills/strokes, area covered and time spent
 *   Neatness & Control   20 marks  -> do brush strokes stay inside one area (inside the lines)?
 */

export const WEIGHTS = { completion: 40, variety: 20, effort: 20, neatness: 20 };
const TARGET_COLORS = 6;      // using 6+ colors gives full variety marks
const REGION_DONE = 0.5;      // a part counts as colored when half of it has paint
const TARGET_SECONDS = 120;   // 2 minutes of coloring gives the full time part of effort

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function performanceMessage(total) {
  if (total >= 90) return { title: "Excellent! You're a Coloring Superstar!" };
  if (total >= 75) return { title: 'Great Work! Keep It Up!' };
  if (total >= 50) return { title: 'Good Try! Keep Practicing!' };
  return { title: "Don't Give Up! Try Again!" };
}

export function starRating(total) {
  if (total >= 90) return 5;
  if (total >= 75) return 4;
  if (total >= 50) return 3;
  if (total >= 25) return 2;
  return 1;
}

/**
 * @param map       region map { labels, sizes, count, size }
 * @param fillMask  pixels painted by click-to-fill (1/0)
 * @param brushMask pixels painted by the brush (1/0)
 * @param strokes   [{ eraser, points: [[x,y], ...] }] in 600x600 coordinates
 * @param colors    Set of hex colors used
 * @param stats     { fills, strokes, seconds }
 */
export function evaluateArtwork({ map, fillMask, brushMask, strokes = [], colors = new Set(), stats = {}, artSize = 600 }) {
  const { labels, sizes, count, size } = map;
  const minRegion = Math.max(6, Math.round(size * size * 0.0002));

  /* ---- 1. completion ---- */
  const coloredPerRegion = new Array(count + 1).fill(0);
  let paperPixels = 0;
  let paintedPixels = 0;
  for (let p = 0; p < labels.length; p += 1) {
    const l = labels[p];
    if (!l) continue;
    paperPixels += 1;
    if (fillMask[p] || brushMask[p]) {
      coloredPerRegion[l] += 1;
      paintedPixels += 1;
    }
  }
  let regionsTotal = 0;
  let regionsDone = 0;
  for (let l = 1; l <= count; l += 1) {
    if (sizes[l] < minRegion) continue;
    regionsTotal += 1;
    if (coloredPerRegion[l] / sizes[l] >= REGION_DONE) regionsDone += 1;
  }
  const completionRatio = regionsTotal ? regionsDone / regionsTotal : 0;
  const areaRatio = paperPixels ? paintedPixels / paperPixels : 0;

  /* ---- 2. variety ---- */
  const usedColors = [...colors].filter((c) => c && c !== '#ffffff');
  const varietyRatio = clamp01(usedColors.length / TARGET_COLORS);

  /* ---- 3. effort ---- */
  const actions = (stats.fills || 0) + (stats.strokes || 0);
  const actionTarget = Math.max(8, Math.round(regionsTotal * 0.6));
  const effortRatio = actions === 0 ? 0
    : 0.5 * clamp01(actions / actionTarget)
      + 0.3 * clamp01(areaRatio / 0.8)
      + 0.2 * clamp01((stats.seconds || 0) / TARGET_SECONDS);

  /* ---- 4. neatness: points of a stroke that leave the stroke's main area ---- */
  const scale = size / artSize;
  let strokePoints = 0;
  let spilledPoints = 0;
  strokes.filter((s) => !s.eraser).forEach((s) => {
    const tally = new Map();
    let inside = 0;
    s.points.forEach(([x, y]) => {
      const px = Math.floor(x * scale);
      const py = Math.floor(y * scale);
      if (px < 0 || py < 0 || px >= size || py >= size) { inside += 1; tally.set(-1, (tally.get(-1) || 0) + 1); return; }
      const l = labels[py * size + px];
      if (!l) return; // on a black line: not counted
      inside += 1;
      tally.set(l, (tally.get(l) || 0) + 1);
    });
    if (!inside) return;
    const main = Math.max(...tally.values());
    strokePoints += inside;
    spilledPoints += inside - main;
  });
  const spillRatio = strokePoints ? spilledPoints / strokePoints : 0;
  let neatRatio = strokePoints ? clamp01(1 - spillRatio * 1.6) : 1;
  if (actions === 0) neatRatio = 0;

  /* ---- scores ---- */
  const scores = {
    completion: Math.round(WEIGHTS.completion * completionRatio),
    variety: Math.round(WEIGHTS.variety * varietyRatio),
    effort: Math.round(WEIGHTS.effort * effortRatio),
    neatness: Math.round(WEIGHTS.neatness * neatRatio),
  };
  const total = scores.completion + scores.variety + scores.effort + scores.neatness;

  /* ---- friendly feedback (short, for kids) ---- */
  const positives = [];
  const suggestions = [];
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (completionRatio >= 0.9) positives.push('You colored almost everything!');
  else if (completionRatio >= 0.5) positives.push('You colored lots of parts.');
  if (usedColors.length >= TARGET_COLORS) positives.push('Beautiful mix of colors!');
  else if (usedColors.length >= 3) positives.push('Nice colors!');
  if (strokePoints && neatRatio >= 0.85) positives.push('You stayed inside the lines!');
  if (!strokePoints && actions > 0) positives.push('Super neat coloring!');
  if (effortRatio >= 0.8) positives.push('You worked really hard!');
  if (!positives.length) positives.push('Great start!');

  const left = regionsTotal - regionsDone;
  if (completionRatio < 0.9 && left > 0) suggestions.push(`Color the ${plural(left, 'white part')} too.`);
  if (usedColors.length < TARGET_COLORS) suggestions.push(`Try ${plural(TARGET_COLORS - usedColors.length, 'more color')}.`);
  if (strokePoints && neatRatio < 0.8) suggestions.push('Go slowly near the lines.');
  if (effortRatio < 0.6) suggestions.push('Take your time and add details.');
  if (!suggestions.length) suggestions.push('Try a new picture next!');

  return {
    total,
    scores,
    stars: starRating(total),
    message: performanceMessage(total),
    positives: positives.slice(0, 3),
    suggestions: suggestions.slice(0, 3),
    details: {
      regionsDone,
      regionsTotal,
      colorsUsed: usedColors.length,
      actions,
      areaPercent: Math.round(areaRatio * 100),
      spillPercent: Math.round(spillRatio * 100),
    },
  };
}
