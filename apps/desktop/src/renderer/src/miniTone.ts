/** SW-048. Maps the live posture guess to the mini indicator tone. */

import type { MiniTone } from '../../shared/miniIndicator';
import type { PostureLabel } from './modelRunner';

export function miniTone(input: { paused: boolean; live: boolean; posture: PostureLabel | null }): MiniTone {
  if (input.paused || !input.live || input.posture == null) return 'idle';
  if (input.posture === 'dik') return 'good';
  if (input.posture === 'one_egik') return 'watch';
  return 'sit';
}
