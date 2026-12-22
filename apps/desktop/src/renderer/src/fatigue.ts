import type { LandmarkPoint } from './posture';

/**
 * SW-083 UTA-RLDD logistic regression weights (ml/fatigue_model.py / ml/results/uta_minutes.csv).
 * Features order: [blinks, perclos, yawns, mean_mar, head_motion].
 */
export const SW083_FATIGUE_MODEL = {
  features: ['blinks', 'perclos', 'yawns', 'mean_mar', 'head_motion'] as const,
  mean: [9.110448, 0.039217, 0.053731, 0.033845, 0.028733] as const,
  scale: [13.874589, 0.111205, 0.284069, 0.044192, 0.057709] as const,
  coef: [-0.354725, 2.249799, 0.309967, 0.383774, 0.078673] as const,
  intercept: 0.403544,
} as const;

const MOUTH_TOP = 13;
const MOUTH_BOTTOM = 14;
const MOUTH_LEFT = 78;
const MOUTH_RIGHT = 308;
const NOSE = 1;

const WINDOW_MS = 60_000;
const CLOSED_REMAINING = 0.2;
const YAWN_MAR = 0.6;
const YAWN_MIN_MS = 500;
const MAX_STEP_MS = 500;

export type FatigueLevel = 'dinc' | 'hafif' | 'yorgun';

export type FatigueSample = {
  tMs: number;
  ear: number | null;
  mar: number | null;
  noseX: number | null;
  noseY: number | null;
  blinksInLastMinute: number;
};

export type FatigueMinuteFeatures = {
  blinks: number;
  perclos: number;
  yawns: number;
  meanMar: number;
  headMotion: number;
  sampleCount: number;
};

export type FatigueAssessment = {
  score: number;
  probability: number;
  level: FatigueLevel;
  features: FatigueMinuteFeatures;
};

export type FatigueComparison = {
  modelScore: number;
  selfReportRating: number;
  selfReportScore: number;
  delta: number;
};

export type FatigueMemory = {
  samples: Array<{
    tMs: number;
    ear: number | null;
    mar: number | null;
    noseX: number | null;
    noseY: number | null;
  }>;
  lastBlinks: number;
};

export const FATIGUE_LEVEL_TEXT: Record<FatigueLevel, string> = {
  dinc: 'Dinç',
  hafif: 'Hafif yorgun',
  yorgun: 'Yorgun',
};

function dist2d(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Mouth Aspect Ratio matching ml/fatigue.py. */
export function marFromFace(faceLandmarks: LandmarkPoint[] | undefined): number | null {
  if (!faceLandmarks) return null;
  const top = faceLandmarks[MOUTH_TOP];
  const bottom = faceLandmarks[MOUTH_BOTTOM];
  const left = faceLandmarks[MOUTH_LEFT];
  const right = faceLandmarks[MOUTH_RIGHT];
  if (!top || !bottom || !left || !right) return null;
  const width = dist2d(left, right);
  if (width < 1e-6) return null;
  return dist2d(top, bottom) / width;
}

/** Nose tip landmark coordinates for head motion tracking. */
export function noseFromFace(faceLandmarks: LandmarkPoint[] | undefined): { x: number; y: number } | null {
  const nose = faceLandmarks?.[NOSE];
  if (!nose) return null;
  return { x: nose.x, y: nose.y };
}

export function emptyFatigueMemory(): FatigueMemory {
  return { samples: [], lastBlinks: 0 };
}

export function observeFatigueSample(memory: FatigueMemory, sample: FatigueSample): FatigueMemory {
  const cutoff = sample.tMs - WINDOW_MS;
  const trimmed = memory.samples.filter((item) => item.tMs >= cutoff && item.tMs <= sample.tMs);
  trimmed.push({
    tMs: sample.tMs,
    ear: sample.ear,
    mar: sample.mar,
    noseX: sample.noseX,
    noseY: sample.noseY,
  });
  return {
    samples: trimmed,
    lastBlinks: sample.blinksInLastMinute,
  };
}

function percentile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (q / 100) * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function countYawns(samples: FatigueMemory['samples']): number {
  let yawns = 0;
  let openSince: number | null = null;
  for (const s of samples) {
    if (s.mar != null && s.mar >= YAWN_MAR) {
      if (openSince == null) openSince = s.tMs;
    } else if (openSince != null) {
      if (s.tMs - openSince >= YAWN_MIN_MS) yawns += 1;
      openSince = null;
    }
  }
  if (openSince != null && samples.length > 0 && samples[samples.length - 1].tMs - openSince >= YAWN_MIN_MS) {
    yawns += 1;
  }
  return yawns;
}

function computeHeadMotion(samples: FatigueMemory['samples']): number {
  let totalDist = 0;
  let totalMs = 0;
  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1];
    const curr = samples[i];
    if (prev.noseX == null || prev.noseY == null || curr.noseX == null || curr.noseY == null) continue;
    const dt = curr.tMs - prev.tMs;
    if (dt <= 0 || dt > MAX_STEP_MS) continue;
    totalDist += Math.hypot(curr.noseX - prev.noseX, curr.noseY - prev.noseY);
    totalMs += dt;
  }
  if (totalMs <= 0) return 0;
  return totalDist / (totalMs / 1000);
}

export function fatigueFeaturesFromMemory(memory: FatigueMemory): FatigueMinuteFeatures {
  const ears = memory.samples.map((s) => s.ear).filter((v): v is number => v != null);
  const mars = memory.samples.map((s) => s.mar).filter((v): v is number => v != null);
  const openEar = percentile(ears, 80);
  const closedCount =
    openEar > 0 ? ears.filter((ear) => ear <= CLOSED_REMAINING * openEar).length : 0;

  return {
    blinks: memory.lastBlinks,
    perclos: ears.length > 0 ? closedCount / ears.length : 0,
    yawns: countYawns(memory.samples),
    meanMar: mars.length > 0 ? mars.reduce((acc, v) => acc + v, 0) / mars.length : 0,
    headMotion: computeHeadMotion(memory.samples),
    sampleCount: memory.samples.length,
  };
}

/**
 * Evaluates SW-083 StandardScaler + LogisticRegression in pure TypeScript.
 * Returns P(drowsy) in [0, 1].
 */
export function predictFatigueProbability(features: FatigueMinuteFeatures): number {
  const vec = [
    features.blinks,
    features.perclos,
    features.yawns,
    features.meanMar,
    features.headMotion,
  ];
  let logit = SW083_FATIGUE_MODEL.intercept;
  for (let i = 0; i < vec.length; i += 1) {
    const scaled = (vec[i] - SW083_FATIGUE_MODEL.mean[i]) / SW083_FATIGUE_MODEL.scale[i];
    logit += scaled * SW083_FATIGUE_MODEL.coef[i];
  }
  return 1 / (1 + Math.exp(-logit));
}

export function fatigueLevelFromScore(score: number): FatigueLevel {
  if (score >= 65) return 'yorgun';
  if (score >= 35) return 'hafif';
  return 'dinc';
}

export function assessFatigue(memory: FatigueMemory): FatigueAssessment {
  const features = fatigueFeaturesFromMemory(memory);
  const probability = predictFatigueProbability(features);
  const score = Math.max(0, Math.min(100, Math.round(probability * 100)));
  return {
    score,
    probability,
    level: fatigueLevelFromScore(score),
    features,
  };
}

/**
 * Compares the client 0–100 fatigue score with the user's end-of-day 1–5 rating.
 * 1 -> 0, 2 -> 25, 3 -> 50, 4 -> 75, 5 -> 100.
 */
export function compareFatigueWithSelfReport(
  modelScore: number,
  rating1to5: number,
): FatigueComparison {
  const clampedRating = Math.max(1, Math.min(5, Math.round(rating1to5)));
  const selfReportScore = (clampedRating - 1) * 25;
  const clampedModel = Math.max(0, Math.min(100, Math.round(modelScore)));
  return {
    modelScore: clampedModel,
    selfReportRating: clampedRating,
    selfReportScore,
    delta: clampedModel - selfReportScore,
  };
}
