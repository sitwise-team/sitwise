/**
 * SW-091. One short corrective move after a posture alert.
 * The sentence is not a medical instruction.
 */

import type { PostureAlertKind } from '../../shared/postureAlert';

export const EXERCISE_TEXT: Record<PostureAlertKind, string> = {
  kambur: 'Omuzlarını geriye al ve sırtını sandalyeye yasla.',
  one_egik: 'Çeneni içeri al ve ekranın üst kenarına bak.',
  yana_yatik: 'İki omzunu aynı hizaya getir.',
};

export function correctiveExercise(kind: PostureAlertKind): string {
  return EXERCISE_TEXT[kind];
}
