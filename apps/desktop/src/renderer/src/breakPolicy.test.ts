import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  POMODORO_BREAK_SEC,
  POMODORO_FOCUS_SEC,
  createBreakPolicyState,
  formatMmSs,
  skipBreak,
  startBreak,
  stepBreakPolicy,
  switchBreakMode,
} from './breakPolicy.ts';

test('pomodoro triggers break after 25 minutes and completes 5 minute break', () => {
  let state = createBreakPolicyState('pomodoro');
  state = stepBreakPolicy(state, { dtSec: POMODORO_FOCUS_SEC, fatigueScore: 10, active: true });
  assert.equal(state.phase, 'due');

  state = startBreak(state);
  assert.equal(state.phase, 'break');
  assert.equal(state.breakRemainingSec, POMODORO_BREAK_SEC);

  state = stepBreakPolicy(state, { dtSec: POMODORO_BREAK_SEC, fatigueScore: 10, active: false });
  assert.equal(state.phase, 'focus');
  assert.equal(state.completedBreaks, 1);
});

test('smart mode adapts focus duration to fatigue score and allows snooze', () => {
  let state = createBreakPolicyState('smart');
  // At 20 min with low fatigue (20), still in focus
  state = stepBreakPolicy(state, { dtSec: 20 * 60, fatigueScore: 20, active: true });
  assert.equal(state.phase, 'focus');

  // When fatigue rises to 70, 15 min threshold is already exceeded -> due
  state = stepBreakPolicy(state, { dtSec: 1, fatigueScore: 70, active: true });
  assert.equal(state.phase, 'due');

  // Snoozing returns to focus for 5 minutes
  state = skipBreak(state);
  assert.equal(state.phase, 'focus');
  state = stepBreakPolicy(state, { dtSec: 60, fatigueScore: 70, active: true });
  assert.equal(state.phase, 'focus');
});

test('switching modes resets to target mode and formatMmSs formats cleanly', () => {
  const smart = createBreakPolicyState('smart');
  const pomo = switchBreakMode(smart, 'pomodoro');
  assert.equal(pomo.mode, 'pomodoro');
  assert.equal(pomo.phase, 'focus');
  assert.equal(formatMmSs(125), '02:05');
});
