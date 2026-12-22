import type { MiniTone } from '../../shared/miniIndicator';

type DikdikFaceProps = {
  tone: MiniTone;
  size?: number;
};

/** Default Dikdik face. Hair and glasses stay on the later customization card. */
export function DikdikFace({ tone, size = 36 }: DikdikFaceProps) {
  const sit = tone === 'sit';
  const watch = tone === 'watch';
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
      <circle cx="-16" cy="-10" r="7" fill="#5A3B2E" />
      <circle cx="0" cy="0" r="17" fill="#FFF4DC" />
      <path d="M -17 3 A 17 17 0 0 1 13 -11 Q 3 -5 -5 -7 Q -10 -1 -11 7 Z" fill="#5A3B2E" />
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
