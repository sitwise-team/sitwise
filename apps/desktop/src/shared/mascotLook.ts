/** Saved Dikdik look. Only these named choices are stored. */

export const HAIR_STYLES = ['bun', 'ponytail', 'curly', 'straight', 'bald'] as const;
export const HAIR_COLORS = ['brown', 'black', 'blonde', 'red', 'gray'] as const;

export type HairStyle = (typeof HAIR_STYLES)[number];
export type HairColor = (typeof HAIR_COLORS)[number];

export type MascotLook = {
  hair: HairStyle;
  hairColor: HairColor;
  glasses: boolean;
};

export const DEFAULT_MASCOT_LOOK: MascotLook = {
  hair: 'bun',
  hairColor: 'brown',
  glasses: false,
};

export const HAIR_STYLE_TEXT: Record<HairStyle, string> = {
  bun: 'Topuz',
  ponytail: 'At kuyruğu',
  curly: 'Kıvırcık',
  straight: 'Düz',
  bald: 'Kel',
};

export const HAIR_COLOR_TEXT: Record<HairColor, string> = {
  brown: 'Kahve',
  black: 'Siyah',
  blonde: 'Sarı',
  red: 'Kızıl',
  gray: 'Gri',
};

export const HAIR_COLOR_HEX: Record<HairColor, string> = {
  brown: '#5A3B2E',
  black: '#23262B',
  blonde: '#D4A017',
  red: '#A34B32',
  gray: '#8A8680',
};

function isHairStyle(value: unknown): value is HairStyle {
  return HAIR_STYLES.includes(value as HairStyle);
}

function isHairColor(value: unknown): value is HairColor {
  return HAIR_COLORS.includes(value as HairColor);
}

export function parseMascotLook(value: unknown): MascotLook {
  if (value == null || typeof value !== 'object') return { ...DEFAULT_MASCOT_LOOK };
  const raw = value as { hair?: unknown; hairColor?: unknown; glasses?: unknown };
  return {
    hair: isHairStyle(raw.hair) ? raw.hair : DEFAULT_MASCOT_LOOK.hair,
    hairColor: isHairColor(raw.hairColor) ? raw.hairColor : DEFAULT_MASCOT_LOOK.hairColor,
    glasses: raw.glasses === true,
  };
}
