import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_MASCOT_LOOK, parseMascotLook } from '../../shared/mascotLook.ts';

test('a missing look stays the default bun', () => {
  assert.deepEqual(parseMascotLook(null), DEFAULT_MASCOT_LOOK);
});

test('a saved curly look with glasses is kept', () => {
  assert.deepEqual(parseMascotLook({ hair: 'curly', hairColor: 'black', glasses: true }), {
    hair: 'curly',
    hairColor: 'black',
    glasses: true,
  });
});

test('an unknown hair or color falls back without dropping glasses', () => {
  assert.deepEqual(parseMascotLook({ hair: 'mohawk', hairColor: 'blue', glasses: true }), {
    hair: 'bun',
    hairColor: 'brown',
    glasses: true,
  });
});
