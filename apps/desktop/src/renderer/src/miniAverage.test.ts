import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MINI_AVERAGE_MS, emptyMiniWindow, observeMiniSample } from './miniAverage.ts';

const upright = {
  neckRatio: 0.04,
  shoulderTilt: 0.01,
  noseShoulderDrop: 0.62,
  distanceCm: 60,
};

test('the mini average stays empty until five seconds of samples exist', () => {
  const first = observeMiniSample(emptyMiniWindow, upright, 0, true);
  const early = observeMiniSample(first.window, upright, MINI_AVERAGE_MS - 1, true);
  assert.equal(early.average, null);
});

test('after five seconds the mini average is the mean of the kept samples', () => {
  let window = emptyMiniWindow;
  window = observeMiniSample(window, upright, 0, true).window;
  window = observeMiniSample(window, { ...upright, neckRatio: 0.06 }, 2500, true).window;
  const ready = observeMiniSample(window, { ...upright, neckRatio: 0.08 }, MINI_AVERAGE_MS, true);
  assert.ok(ready.average);
  assert.equal(ready.average.neckRatio, (0.04 + 0.06 + 0.08) / 3);
  assert.equal(ready.average.noseShoulderDrop, 0.62);
});

test('a short lean does not dominate the five-second average', () => {
  let window = emptyMiniWindow;
  for (let t = 0; t <= MINI_AVERAGE_MS; t += 500) {
    const sample = t >= MINI_AVERAGE_MS - 500 ? { ...upright, noseShoulderDrop: 0.4 } : upright;
    window = observeMiniSample(window, sample, t, true).window;
  }
  const ready = observeMiniSample(window, upright, MINI_AVERAGE_MS + 500, true);
  assert.ok(ready.average);
  assert.ok(ready.average.noseShoulderDrop > 0.55);
});

test('losing the live camera clears the mini window', () => {
  const started = observeMiniSample(emptyMiniWindow, upright, 0, true);
  const stopped = observeMiniSample(started.window, upright, MINI_AVERAGE_MS, false);
  assert.equal(stopped.average, null);
  assert.equal(stopped.window.samples.length, 0);
});
