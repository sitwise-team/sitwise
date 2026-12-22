/** Saved break choice. When to suggest a break is SW-054, not this screen. */
export const BREAK_MODES = ['pomodoro', 'smart', 'off'] as const;

export type BreakMode = (typeof BREAK_MODES)[number];

export const BREAK_MODE_KEY = 'sitwise.breakMode';

/** Acceptance text for SW-055. The settings screen shows this sentence. */
export const PRIVACY_TEXT =
  'Görüntü kaydedilmez. Kareler diske yazılmaz ve hiçbir yere gönderilmez. Bilgisayardan yalnızca duruş, mesafe ve kırpma sayıları çıkar.';

export function isBreakMode(value: string): value is BreakMode {
  return (BREAK_MODES as readonly string[]).includes(value);
}

export function storedBreakMode(raw: string | null): BreakMode {
  return raw != null && isBreakMode(raw) ? raw : 'off';
}

export function breakModeCopy(mode: BreakMode): { title: string; detail: string } {
  if (mode === 'pomodoro') {
    return {
      title: 'Pomodoro',
      detail: '25 dakika çalışma, ardından 5 dakika mola.',
    };
  }
  if (mode === 'smart') {
    return {
      title: 'Akıllı mola',
      detail: 'Mola, duruş ve göz kırpmaya göre önerilir.',
    };
  }
  return {
    title: 'Kapalı',
    detail: 'Mola önerisi yok.',
  };
}
