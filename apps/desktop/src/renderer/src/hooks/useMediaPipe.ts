import { useEffect, useRef, useState, type RefObject } from 'react';
import { FaceLandmarker, FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { blinksInLastMinute, emptyBlinkMemory, observeBlink, type BlinkMemory } from '../blink';
import {
  assessFatigue,
  emptyFatigueMemory,
  observeFatigueSample,
  type FatigueAssessment,
  type FatigueMemory,
} from '../fatigue';
import { featuresFromFrame } from '../features';
import { meanLuma } from '../light';

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm';
const FACE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const POSE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export type MediaPipeState = {
  fps: number;
  inferenceTimeMs: number;
  faceDetected: boolean;
  poseDetected: boolean;
  neckRatio: number | null;
  shoulderTilt: number | null;
  distanceCm: number | null;
  noseShoulderDrop: number | null;
  frameSeq: number;
  ear: number | null;
  blinksInLastMinute: number;
  fatigue: FatigueAssessment;
  brightness: number | null;
  ready: boolean;
  error: string | null;
};

const initialState: MediaPipeState = {
  fps: 0,
  inferenceTimeMs: 0,
  faceDetected: false,
  poseDetected: false,
  neckRatio: null,
  shoulderTilt: null,
  distanceCm: null,
  noseShoulderDrop: null,
  frameSeq: 0,
  ear: null,
  blinksInLastMinute: 0,
  fatigue: assessFatigue(emptyFatigueMemory()),
  brightness: null,
  ready: false,
  error: null,
};

/**
 * SW-008: FaceLandmarker + PoseLandmarker (GPU) ile canlı kare ölçümü.
 * Modeller bir kez yüklenir; döngü yalnızca kamera canlıyken döner.
 */
export function useMediaPipe(videoRef: RefObject<HTMLVideoElement | null>, enabled: boolean): MediaPipeState {
  const [state, setState] = useState<MediaPipeState>(initialState);
  const faceRef = useRef<FaceLandmarker | null>(null);
  const poseRef = useRef<PoseLandmarker | null>(null);
  const blinkRef = useRef<BlinkMemory>(emptyBlinkMemory);
  const fatigueRef = useRef<FatigueMemory>(emptyFatigueMemory());
  const timestampRef = useRef(0);
  const lightCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const created: { face: FaceLandmarker | null; pose: PoseLandmarker | null } = { face: null, pose: null };
    let cancelled = false;

    const load = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
        if (cancelled) return;

        const face = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numFaces: 1,
        });
        if (cancelled) {
          face.close();
          return;
        }
        created.face = face;

        const pose = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: POSE_MODEL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        if (cancelled) {
          pose.close();
          return;
        }
        created.pose = pose;

        faceRef.current = face;
        poseRef.current = pose;
        setState((s) => ({ ...s, ready: true, error: null }));
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('[mediapipe]', message);
        if (!cancelled) setState((s) => ({ ...s, ready: false, error: message }));
      }
    };

    void load();

    return () => {
      cancelled = true;
      created.face?.close();
      created.pose?.close();
      faceRef.current = null;
      poseRef.current = null;
      setState(initialState);
    };
  }, []);

  useEffect(() => {
    const face = faceRef.current;
    const pose = poseRef.current;
    if (!enabled || !face || !pose) return;

    let raf = 0;
    let frames = 0;
    let inferenceSum = 0;
    let windowStart = performance.now();

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth < 2) return;

      try {
        let started = performance.now();
        if (started <= timestampRef.current) started = timestampRef.current + 1;
        timestampRef.current = started;

        const faceResult = face.detectForVideo(video, started);
        const poseResult = pose.detectForVideo(video, started);
        const elapsed = performance.now() - started;

        frames += 1;
        inferenceSum += elapsed;

        const now = performance.now();
        const features = featuresFromFrame(
          poseResult.landmarks[0],
          faceResult.faceLandmarks[0],
          video.videoWidth,
          video.videoHeight,
        );
        blinkRef.current = observeBlink(blinkRef.current, features.ear, now);
        const blinks = blinksInLastMinute(blinkRef.current);
        fatigueRef.current = observeFatigueSample(fatigueRef.current, {
          tMs: now,
          ear: features.ear,
          mar: features.mar,
          noseX: features.noseX,
          noseY: features.noseY,
          blinksInLastMinute: blinks,
        });
        const fatigue = assessFatigue(fatigueRef.current);
        const brightness = readBrightness(video, lightCanvasRef);
        setState((s) => ({
          ...s,
          fps: frames > 0 ? (frames * 1000) / (now - windowStart) : 0,
          inferenceTimeMs: frames > 0 ? inferenceSum / frames : 0,
          faceDetected: faceResult.faceLandmarks.length > 0,
          poseDetected: poseResult.landmarks.length > 0,
          neckRatio: features.neckRatio,
          shoulderTilt: features.shoulderTilt,
          distanceCm: features.distanceCm,
          noseShoulderDrop: features.noseShoulderDrop,
          frameSeq: s.frameSeq + 1,
          ear: features.ear,
          blinksInLastMinute: blinks,
          fatigue,
          brightness,
        }));
        if (now - windowStart >= 1000) {
          frames = 0;
          inferenceSum = 0;
          windowStart = now;
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('[mediapipe]', message);
        setState((s) => ({ ...s, error: message }));
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, state.ready, videoRef]);

  return state;
}

/** Reads a small copy of the live frame. The pixels are not stored. */
function readBrightness(video: HTMLVideoElement, canvasRef: { current: HTMLCanvasElement | null }): number | null {
  const canvas = canvasRef.current ?? document.createElement('canvas');
  canvasRef.current = canvas;
  canvas.width = 64;
  canvas.height = 48;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return meanLuma(context.getImageData(0, 0, canvas.width, canvas.height).data);
}
