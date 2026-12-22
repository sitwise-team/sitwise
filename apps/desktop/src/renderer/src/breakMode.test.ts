import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PRIVACY_TEXT, breakModeCopy, storedBreakMode } from './breakMode.ts';

test('the settings privacy line says images are not saved', () => {
  assert.match(PRIVACY_TEXT, /Görüntü kaydedilmez/);
  assert.match(PRIVACY_TEXT, /gönderilmez/);
});

test('pomodoro states 25 minutes of work and 5 minutes of break', () => {
  const copy = breakModeCopy('pomodoro');
  assert.equal(copy.title, 'Pomodoro');
  assert.match(copy.detail, /25 dakika/);
  assert.match(copy.detail, /5 dakika/);
});

test('smart break names posture and blinks', () => {
  assert.match(breakModeCopy('smart').detail, /duruş/);
  assert.match(breakModeCopy('smart').detail, /kırpma/);
});

test('off says there is no break suggestion', () => {
  assert.match(breakModeCopy('off').detail, /yok/);
});

test('an unknown saved value stays off', () => {
  assert.equal(storedBreakMode(null), 'off');
  assert.equal(storedBreakMode('weekly'), 'off');
  assert.equal(storedBreakMode('pomodoro'), 'pomodoro');
});
