import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fit, pan, zoomAt } from '../src/zoom.js';

const start = { scale: 1, x: 0, y: 0 };
const center = { x: 0, y: 0 };

test('the entire print fits before zooming, from portrait to panorama', () => {
  const viewport = { viewWidth: 1200, viewHeight: 800 };
  for (const [ratio, width, height] of [[0.5, 400, 800], [1.5, 1200, 800], [6, 1200, 200]]) {
    const box = fit(1200, 800, ratio);
    assert.deepEqual(box, { ...viewport, width, height });
    assert.deepEqual(pan(box, 1, 30, -65), start);
  }
});

test('zoom tracks the focal point, including when two fingers move together', () => {
  const box = fit(1000, 800, 1.25);
  const focus = { x: 150, y: -80 };
  const enlarged = zoomAt(box, start, 2, focus);
  assert.deepEqual(enlarged, { scale: 2, x: -150, y: 80 });
  const moved = { x: 120, y: -20 };
  const pinch = zoomAt(box, enlarged, 3, focus, moved);
  assert.deepEqual(pinch, { scale: 3, x: -330, y: 220 });
  assert.deepEqual(zoomAt(box, pinch, 3, moved, focus), { scale: 3, x: -300, y: 160 });
});

test('dragging stops at the edge and only moves along overflowing axes', () => {
  assert.deepEqual(pan(fit(1000, 800, 5), 2, 990, 750), { scale: 2, x: 500, y: 0 });
  assert.deepEqual(pan(fit(1000, 800, .5), 2, 700, -900), { scale: 2, x: 0, y: -400 });
});

test('zoom limits protect against overshoot and restore the centred view', () => {
  const box = fit(900, 600, 1.5);
  const zoomed = zoomAt(box, start, 10, center);
  assert.deepEqual(zoomed, { scale: 6, x: 0, y: 0 });
  assert.deepEqual(zoomAt(box, zoomed, .25, { x: 20, y: 50 }), start);
});
