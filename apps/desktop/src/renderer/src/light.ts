/**
 * SW-093. Calibration light check. The frame stays in memory.
 * Mean luma is a 0–255 number. The cutoff is a SitWise line, not a learned model.
 * SitWise-Desk files have no image, so this line was not fit on those sittings.
 */

export const MIN_CALIBRATION_LUMA = 50;
export const MIN_LIGHT_SAMPLES = 10;

export type CalibrationLight = 'ok' | 'dark' | 'unknown';

/** Rec. 709 luma. `rgba` is packed as r, g, b, a, r, g, b, a, ... */
export function meanLuma(rgba: ArrayLike<number>): number {
  let sum = 0;
  let count = 0;
  for (let index = 0; index + 2 < rgba.length; index += 16) {
    const red = rgba[index] ?? 0;
    const green = rgba[index + 1] ?? 0;
    const blue = rgba[index + 2] ?? 0;
    sum += 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    count += 1;
  }
  return count === 0 ? 0 : sum / count;
}

export function calibrationLight(samples: readonly number[]): CalibrationLight {
  if (samples.length < MIN_LIGHT_SAMPLES) return 'unknown';
  const mean = samples.reduce((total, value) => total + value, 0) / samples.length;
  return mean < MIN_CALIBRATION_LUMA ? 'dark' : 'ok';
}
