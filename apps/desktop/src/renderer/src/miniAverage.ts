/** SW-048. The mini indicator reads a 5-second average, so a brief wobble does not flip the label. */

export const MINI_AVERAGE_MS = 5000;

export type MiniFeatureSample = {
  tMs: number;
  neckRatio: number;
  shoulderTilt: number;
  noseShoulderDrop: number;
  distanceCm: number;
};

export type MiniFeatureAverage = {
  neckRatio: number;
  shoulderTilt: number;
  noseShoulderDrop: number;
  distanceCm: number;
};

export type MiniWindow = {
  startedMs: number | null;
  samples: MiniFeatureSample[];
};

export const emptyMiniWindow: MiniWindow = {
  startedMs: null,
  samples: [],
};

export function observeMiniSample(
  window: MiniWindow,
  sample: Omit<MiniFeatureSample, 'tMs'> | null,
  nowMs: number,
  live: boolean,
): { window: MiniWindow; average: MiniFeatureAverage | null } {
  if (!live) return { window: emptyMiniWindow, average: null };

  const startedMs = window.startedMs ?? nowMs;
  const nextSamples =
    sample == null
      ? window.samples.filter((item) => nowMs - item.tMs <= MINI_AVERAGE_MS)
      : [...window.samples, { ...sample, tMs: nowMs }].filter((item) => nowMs - item.tMs <= MINI_AVERAGE_MS);
  const nextWindow = { startedMs, samples: nextSamples };

  if (nowMs - startedMs < MINI_AVERAGE_MS || nextSamples.length === 0) {
    return { window: nextWindow, average: null };
  }

  const total = nextSamples.reduce(
    (sum, item) => ({
      neckRatio: sum.neckRatio + item.neckRatio,
      shoulderTilt: sum.shoulderTilt + item.shoulderTilt,
      noseShoulderDrop: sum.noseShoulderDrop + item.noseShoulderDrop,
      distanceCm: sum.distanceCm + item.distanceCm,
    }),
    { neckRatio: 0, shoulderTilt: 0, noseShoulderDrop: 0, distanceCm: 0 },
  );
  const count = nextSamples.length;
  return {
    window: nextWindow,
    average: {
      neckRatio: total.neckRatio / count,
      shoulderTilt: total.shoulderTilt / count,
      noseShoulderDrop: total.noseShoulderDrop / count,
      distanceCm: total.distanceCm / count,
    },
  };
}
