import assert from 'node:assert/strict';
import { test } from 'node:test';

import { miniTone } from './miniTone.ts';

test('upright posture paints the mini indicator good', () => {
  assert.equal(miniTone({ paused: false, live: true, posture: 'dik' }), 'good');
});

test('a forward lean paints watch, a slouch or side lean paints sit up', () => {
  assert.equal(miniTone({ paused: false, live: true, posture: 'one_egik' }), 'watch');
  assert.equal(miniTone({ paused: false, live: true, posture: 'kambur' }), 'sit');
  assert.equal(miniTone({ paused: false, live: true, posture: 'yana_yatik' }), 'sit');
});

test('pause or a missing face leaves the mini indicator idle', () => {
  assert.equal(miniTone({ paused: true, live: true, posture: 'dik' }), 'idle');
  assert.equal(miniTone({ paused: false, live: false, posture: 'dik' }), 'idle');
  assert.equal(miniTone({ paused: false, live: true, posture: null }), 'idle');
});
