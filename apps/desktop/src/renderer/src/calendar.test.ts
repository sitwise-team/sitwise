import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canOpenMonth,
  isFutureDate,
  monthCells,
  monthRange,
  monthTitle,
  panelHeading,
  parseFatigueScore,
  shiftMonth,
} from './calendar.ts';

test('December 2026 starts on Tuesday and keeps Monday first', () => {
  const cells = monthCells(2026, 11);
  assert.equal(cells[0]?.date, null);
  assert.equal(cells[1]?.date, '2026-12-01');
  assert.equal(cells[1]?.day, 1);
  assert.equal(cells.filter((cell) => cell.date).length, 31);
  assert.equal(cells.length % 7, 0);
});

test('a past day can be opened and a future day cannot', () => {
  assert.equal(isFutureDate('2026-12-20', '2026-12-21'), false);
  assert.equal(isFutureDate('2026-12-22', '2026-12-21'), true);
  assert.equal(panelHeading('2026-12-21', '2026-12-21'), 'Bugün');
  assert.equal(panelHeading('2026-12-03', '2026-12-21'), '03.12.2026');
});

test('the month range covers the first and last day', () => {
  assert.deepEqual(monthRange(2026, 11), { start: '2026-12-01', end: '2026-12-31' });
  assert.equal(monthTitle(2026, 11), 'Aralık 2026');
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, monthIndex: 11 });
  assert.equal(canOpenMonth(2026, 11, '2026-12-21'), true);
  assert.equal(canOpenMonth(2027, 0, '2026-12-21'), false);
});

test('the fatigue answer stays between 1 and 5', () => {
  assert.equal(parseFatigueScore('1'), 1);
  assert.equal(parseFatigueScore('5'), 5);
  assert.equal(parseFatigueScore('0'), null);
  assert.equal(parseFatigueScore('6'), null);
  assert.equal(parseFatigueScore('3.5'), null);
  assert.equal(parseFatigueScore(null), null);
});
