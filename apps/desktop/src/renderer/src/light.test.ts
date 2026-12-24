import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MIN_CALIBRATION_LUMA, calibrationLight, meanLuma } from './light.ts';

function fill(value: number, pixels: number): number[] {
  const rgba: number[] = [];
  for (let index = 0; index < pixels; index += 1) {
    rgba.push(value, value, value, 255);
  }
  return rgba;
}

test('a dark frame has a low mean luma', () => {
  assert.ok(meanLuma(fill(10, 8)) < MIN_CALIBRATION_LUMA);
});

test('a lit frame stays above the calibration line', () => {
  assert.ok(meanLuma(fill(180, 8)) >= MIN_CALIBRATION_LUMA);
});

test('too few light samples stay unknown', () => {
  assert.equal(calibrationLight([20, 20, 20]), 'unknown');
});

test('a dark sit is rejected', () => {
  assert.equal(calibrationLight(Array.from({ length: 12 }, () => 20)), 'dark');
});

test('a lit sit is accepted', () => {
  assert.equal(calibrationLight(Array.from({ length: 12 }, () => 120)), 'ok');
});
