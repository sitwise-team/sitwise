export type BreakMode = 'smart' | 'pomodoro';

export type BreakPhase = 'focus' | 'due' | 'break';

export type BreakPolicyState = {
  mode: BreakMode;
  phase: BreakPhase;
  focusElapsedSec: number;
  breakRemainingSec: number;
  snoozedUntilSec: number;
  completedBreaks: number;
  reason: string;
};

export const POMODORO_FOCUS_SEC = 25 * 60;
export const POMODORO_BREAK_SEC = 5 * 60;
export const SMART_BREAK_SEC = 5 * 60;
export const SMART_SNOOZE_SEC = 5 * 60;

export const BREAK_MODE_LABEL: Record<BreakMode, string> = {
  smart: 'Akıllı mola',
  pomodoro: 'Pomodoro (25/5)',
};

export function smartTargetFocusSec(fatigueScore: number): number {
  if (fatigueScore >= 65) return 15 * 60;
  if (fatigueScore >= 35) return 30 * 60;
  return 45 * 60;
}

export function createBreakPolicyState(mode: BreakMode = 'smart'): BreakPolicyState {
  return {
    mode,
    phase: 'focus',
    focusElapsedSec: 0,
    breakRemainingSec: mode === 'pomodoro' ? POMODORO_BREAK_SEC : SMART_BREAK_SEC,
    snoozedUntilSec: 0,
    completedBreaks: 0,
    reason: mode === 'pomodoro' ? '25 dk odaklanma süresi' : 'Yorgunluk skoruna göre uyarlanır',
  };
}

export function switchBreakMode(state: BreakPolicyState, mode: BreakMode): BreakPolicyState {
  if (state.mode === mode) return state;
  return createBreakPolicyState(mode);
}

export function targetFocusSec(state: BreakPolicyState, fatigueScore: number): number {
  const base = state.mode === 'pomodoro' ? POMODORO_FOCUS_SEC : smartTargetFocusSec(fatigueScore);
  return Math.max(base, state.snoozedUntilSec);
}

export function stepBreakPolicy(
  state: BreakPolicyState,
  input: { dtSec: number; fatigueScore: number; active: boolean },
): BreakPolicyState {
  const dt = Math.max(0, input.dtSec);
  if (dt === 0) return state;

  if (state.phase === 'break') {
    const nextBreak = Math.max(0, state.breakRemainingSec - dt);
    if (nextBreak === 0) {
      return {
        ...createBreakPolicyState(state.mode),
        completedBreaks: state.completedBreaks + 1,
        reason: 'Mola tamamlandı, yeni odaklanma başladı',
      };
    }
    return {
      ...state,
      breakRemainingSec: nextBreak,
      reason: 'Mola devam ediyor',
    };
  }

  if (!input.active) return state;

  const elapsed = state.focusElapsedSec + dt;
  const target = targetFocusSec(state, input.fatigueScore);

  if (state.phase === 'focus' && elapsed >= target) {
    const dueReason =
      state.mode === 'pomodoro'
        ? '25 dk Pomodoro süresi doldu'
        : input.fatigueScore >= 65
          ? `Yorgunluk skoru yüksek (${input.fatigueScore}/100) — erken mola öneriliyor`
          : 'Odaklanma süresi doldu — kısa bir mola ver';
    return {
      ...state,
      phase: 'due',
      focusElapsedSec: elapsed,
      reason: dueReason,
    };
  }

  return {
    ...state,
    focusElapsedSec: elapsed,
  };
}

export function startBreak(state: BreakPolicyState): BreakPolicyState {
  return {
    ...state,
    phase: 'break',
    breakRemainingSec: state.mode === 'pomodoro' ? POMODORO_BREAK_SEC : SMART_BREAK_SEC,
    reason: 'Mola başladı — gözlerini dinlendir',
  };
}

export function skipBreak(state: BreakPolicyState): BreakPolicyState {
  return {
    ...state,
    phase: 'focus',
    snoozedUntilSec: state.focusElapsedSec + SMART_SNOOZE_SEC,
    reason: 'Mola 5 dk ertelendi',
  };
}

export function formatMmSs(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
