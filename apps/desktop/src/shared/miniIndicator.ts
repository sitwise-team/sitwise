/** Mini indicator state. Only a posture tone crosses the bridge. No camera frame. */

export const MINI_TONES = ['good', 'watch', 'sit', 'idle'] as const;

export type MiniTone = (typeof MINI_TONES)[number];

export type MiniState = {
  tone: MiniTone;
};

export const MINI_TONE_TEXT: Record<MiniTone, string> = {
  good: 'İyi',
  watch: 'Dikkat',
  sit: 'Dik otur',
  idle: 'İzleniyor',
};

export function isMiniTone(value: unknown): value is MiniTone {
  return value === 'good' || value === 'watch' || value === 'sit' || value === 'idle';
}

export function parseMiniState(value: unknown): MiniState | null {
  if (value == null || typeof value !== 'object') return null;
  const tone = (value as { tone?: unknown }).tone;
  if (!isMiniTone(tone)) return null;
  return { tone };
}
