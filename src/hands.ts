/** MediaPipe HandLandmarker 래퍼: 웹캠 프레임 → 손별 랜드마크. */
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { Point } from './gesture';

// wasm 번들은 package.json의 @mediapipe/tasks-vision 버전과 맞춰야 한다
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export async function createHandTracker(): Promise<HandLandmarker> {
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  return HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numHands: 2,
  });
}

export function detectHands(tracker: HandLandmarker, video: HTMLVideoElement, nowMs: number): Point[][] {
  return tracker.detectForVideo(video, nowMs).landmarks;
}
