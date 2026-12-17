import assert from 'node:assert/strict';
import { test } from 'node:test';

import { validateTestSessionExport } from './testExport.ts';

test('accepts valid single-session numeric CSV for test_locked export', () => {
  const csv = 'person_code,session,t_s,label\nP01,S01,0.2,dik\nP01,S01,0.4,dik\n';
  const result = validateTestSessionExport('P01_S01_2026-12-16.csv', csv);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.rowCount, 2);
  }
});

test('rejects invalid filename or image payload', () => {
  const csv = 'person_code,session,t_s,label\nP01,S01,0.2,dik\n';
  assert.equal(validateTestSessionExport('../evil.csv', csv).ok, false);
  assert.equal(
    validateTestSessionExport('P01_S01_2026-12-16.csv', `${csv}data:image/png;base64,abc`).ok,
    false,
  );
  assert.equal(validateTestSessionExport('P01_S01_2026-12-16.csv', 'person_code,session\n').ok, false);
});
