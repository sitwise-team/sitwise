import assert from 'node:assert/strict';
import { test } from 'node:test';

import { correctiveExercise } from './exercise.ts';

test('a slouch asks for the shoulders and the chair back', () => {
  assert.match(correctiveExercise('kambur'), /Omuzlarını geriye al/);
});

test('a forward lean asks to tuck the chin', () => {
  assert.match(correctiveExercise('one_egik'), /Çeneni içeri al/);
});

test('a side lean asks to level the shoulders', () => {
  assert.match(correctiveExercise('yana_yatik'), /aynı hizaya/);
});
