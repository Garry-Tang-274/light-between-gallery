// All offsets are CSS pixels relative to the centre of the viewing area.
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));

export function fit(viewWidth, viewHeight, ratio) {
  const width = Math.min(viewWidth, viewHeight * ratio);
  return { width, height: width / ratio, viewWidth, viewHeight };
}

export function pan(box, scale, x, y) {
  const dx = Math.max(0, (box.width * scale - box.viewWidth) / 2);
  const dy = Math.max(0, (box.height * scale - box.viewHeight) / 2);
  return { scale, x: dx ? clamp(x, -dx, dx) : 0, y: dy ? clamp(y, -dy, dy) : 0 };
}

// Let the point under a cursor or between two fingers stay put as the scale changes.
export function zoomAt(box, current, target, from, to = from) {
  const scale = clamp(target, 1, 6);
  const factor = scale / current.scale;
  return pan(box, scale,
    to.x - (from.x - current.x) * factor,
    to.y - (from.y - current.y) * factor);
}
