// Approximate each rounded corner with scanlines; identical rows are merged.
function roundedWindowRegion(width, height, radius) {
  const r = Math.min(radius, Math.floor(width / 2), Math.floor(height / 2));
  if (r <= 0) return [{ x: 0, y: 0, width, height }];
  const top = [];
  for (let y = 0; y < r; y++) {
    const inset = Math.round(r - Math.sqrt(r * r - (r - y - 0.5) ** 2));
    const previous = top.at(-1);
    if (previous?.x === inset) previous.height++;
    else top.push({ x: inset, y, width: width - 2 * inset, height: 1 });
  }
  const middle = height > 2 * r ? [{ x: 0, y: r, width, height: height - 2 * r }] : [];
  return [...top, ...middle, ...top.slice().reverse().map(rect => ({ ...rect, y: height - rect.y - rect.height }))];
}
module.exports = { roundedWindowRegion };
