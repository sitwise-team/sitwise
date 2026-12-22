import type { MiniTone } from '../../shared/miniIndicator';
import { DEFAULT_MASCOT_LOOK, HAIR_COLOR_HEX, type MascotLook } from '../../shared/mascotLook';

type DikdikFaceProps = {
  tone: MiniTone;
  look?: MascotLook;
  size?: number;
};

function BackHair({ look }: { look: MascotLook }) {
  const color = HAIR_COLOR_HEX[look.hairColor];
  if (look.hair === 'bald') return null;
  if (look.hair === 'ponytail') return <ellipse cx="-18" cy="-2" rx="5" ry="11" fill={color} />;
  if (look.hair === 'curly') {
    return (
      <>
        <circle cx="-12" cy="-12" r="6" fill={color} />
        <circle cx="-4" cy="-16" r="6.5" fill={color} />
        <circle cx="6" cy="-14" r="6" fill={color} />
        <circle cx="13" cy="-8" r="5.5" fill={color} />
        <circle cx="-16" cy="-4" r="5" fill={color} />
      </>
    );
  }
  if (look.hair === 'straight') {
    return (
      <>
        <path d="M -16 -2 Q -18 10 -14 16" stroke={color} strokeWidth="5" />
        <path d="M 14 -4 Q 18 8 15 16" stroke={color} strokeWidth="5" />
      </>
    );
  }
  return <circle cx="-16" cy="-10" r="7" fill={color} />;
}

/** Dikdik face for the mini indicator. Hair and glasses come from the saved look. */
export function DikdikFace({ tone, look = DEFAULT_MASCOT_LOOK, size = 36 }: DikdikFaceProps) {
  const sit = tone === 'sit';
  const watch = tone === 'watch';
  const hair = HAIR_COLOR_HEX[look.hairColor];
  return (
    <svg
      width={size}
      height={size}
      viewBox="-24 -21 46 44"
      fill="none"
      stroke="#23262B"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <BackHair look={look} />
      <circle cx="0" cy="0" r="17" fill="#FFF4DC" />
      {look.hair !== 'bald' && <path d="M -17 3 A 17 17 0 0 1 13 -11 Q 3 -5 -5 -7 Q -10 -1 -11 7 Z" fill={hair} />}
      {look.glasses && (
        <>
          <circle cx="-2" cy="0" r="5.2" />
          <circle cx="9" cy="0" r="5.2" />
          <path d="M 3.2 0 H 3.8" />
        </>
      )}
      {sit ? (
        <path d="M -5 0 H 0 M 6 0 H 11" />
      ) : watch ? (
        <>
          <circle cx="-2" cy="0" r="2.3" fill="#23262B" stroke="none" />
          <circle cx="9" cy="0" r="2.3" fill="#23262B" stroke="none" />
        </>
      ) : (
        <path d="M -5 0 Q -2 -5 1 0 M 6 0 Q 9 -5 12 0" />
      )}
      {sit ? <path d="M -1 9 Q 4 5 9 9" /> : watch ? <path d="M 0 8 H 9" /> : <path d="M -1 7 Q 4 12 9 7" />}
    </svg>
  );
}
