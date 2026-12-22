import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  assessFatigue,
  compareFatigueWithSelfReport,
  emptyFatigueMemory,
  observeFatigueSample,
  predictFatigueProbability,
} from './fatigue.ts';

test('SW-083 logistic regression matches Python reference on uta_minutes row 0', () => {
  // Row 0 of ml/results/uta_minutes.csv: blinks=10, perclos=0, yawns=0, mean_mar=0.1517, head_motion=0.1207
  const prob = predictFatigueProbability({
    blinks: 10,
    perclos: 0,
    yawns: 0,
    meanMar: 0.1517,
    headMotion: 0.1207,
    sampleCount: 1,
  });
  assert.ok(Math.abs(prob - 0.663211) < 1e-3, `got ${prob}`);
});

test('high PERCLOS and yawns raise the 0-100 fatigue score', () => {
  let mem = emptyFatigueMemory();
  // 8 open frames + 4 closed frames -> PERCLOS ~ 0.33, plus a 600ms yawn
  for (let i = 0; i < 12; i += 1) {
    const tMs = i * 200;
    const isClosed = i >= 8;
    const isYawn = i >= 6 && i <= 9;
    mem = observeFatigueSample(mem, {
      tMs,
      ear: isClosed ? 0.04 : 0.32,
      mar: isYawn ? 0.72 : 0.1,
      noseX: 0.5,
      noseY: 0.5,
      blinksInLastMinute: 12,
    });
  }
  const assessment = assessFatigue(mem);
  assert.ok(assessment.score >= 65, `expected yorgun score >= 65, got ${assessment.score}`);
  assert.equal(assessment.level, 'yorgun');
  assert.equal(assessment.features.yawns, 1);
});

test('end-of-day 1-5 self report maps to 0-100 and computes delta', () => {
  const cmp = compareFatigueWithSelfReport(70, 4);
  assert.equal(cmp.selfReportRating, 4);
  assert.equal(cmp.selfReportScore, 75);
  assert.equal(cmp.delta, -5);
});
