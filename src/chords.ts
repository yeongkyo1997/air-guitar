/** 기타 코드 정의와 "현 길이 → 근음 구간", "현 기울기 → 장·단조" 매핑. 순수 로직만 둔다(테스트 대상). */

export interface Chord {
  name: string;
  /** 6번줄(저음 E)부터 1번줄까지의 MIDI 음. null = 치지 않는 줄 */
  strings: readonly (number | null)[];
}

// 표준 튜닝 개방현: E2 A2 D3 G3 B3 E4
const OPEN = [40, 45, 50, 55, 59, 64] as const;

/** 프렛 표기("x32010")를 MIDI 음 배열로 바꾼다. 10프렛 이상은 쓰지 않는다. */
export function fromFrets(name: string, frets: string): Chord {
  if (frets.length !== 6) throw new Error(`${name}: 프렛 표기는 6글자여야 합니다`);
  const strings = [...frets].map((f, i) => (f === 'x' ? null : OPEN[i]! + Number.parseInt(f, 10)));
  return { name, strings };
}

/** 현 길이 순서(짧음 → 김)의 근음. 0 = C */
export const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export type Quality = 'major' | 'minor';

/** 개방현 코드가 있으면 그것을 쓴다(소리가 가장 기타답다) */
const OPEN_SHAPES: Partial<Record<string, string>> = {
  C: 'x32010', D: 'xx0232', E: '022100', G: '320003', A: 'x02220',
  Dm: 'xx0231', Em: '022000', Am: 'x02210',
};

// 바레 코드 모양: 6번줄 근음(E 모양), 5번줄 근음(A 모양). 숫자는 바레 프렛 기준 상대값
const E_SHAPE: Record<Quality, readonly (number | null)[]> = { major: [0, 2, 2, 1, 0, 0], minor: [0, 2, 2, 0, 0, 0] };
const A_SHAPE: Record<Quality, readonly (number | null)[]> = { major: [null, 0, 2, 2, 2, 0], minor: [null, 0, 2, 2, 1, 0] };

function barre(name: string, shape: readonly (number | null)[], fret: number): Chord {
  return { name, strings: shape.map((f, i) => (f === null ? null : OPEN[i]! + fret + f)) };
}

const cache = new Map<string, Chord>();

/**
 * 근음(0..11)과 장·단조로 코드를 만든다. 개방현 모양이 없으면 E 모양과 A 모양 바레 중
 * 더 낮은 프렛에서 잡히는 쪽을 쓴다.
 */
export function chordAt(root: number, quality: Quality): Chord {
  const name = ROOTS[root]! + (quality === 'minor' ? 'm' : '');
  const hit = cache.get(name);
  if (hit) return hit;
  const open = OPEN_SHAPES[name];
  const eFret = (root - 4 + 12) % 12 || 12; // 6번줄(E)에서 근음 프렛
  const aFret = (root - 9 + 12) % 12 || 12; // 5번줄(A)에서 근음 프렛
  const chord = open
    ? fromFrets(name, open)
    : eFret <= aFret ? barre(name, E_SHAPE[quality], eFret) : barre(name, A_SHAPE[quality], aFret);
  cache.set(name, chord);
  return chord;
}

/** 현 기울기(수평선과 이루는 각, 0..90도) → 장·단조. 수평이면 장조, 기울이면 단조 */
export const MINOR_ON_DEG = 22;
export const MINOR_OFF_DEG = 14;

export function qualityFor(tiltDeg: number, prev: Quality | null): Quality {
  if (prev === 'minor') return tiltDeg < MINOR_OFF_DEG ? 'major' : 'minor';
  return tiltDeg > MINOR_ON_DEG ? 'minor' : 'major';
}

/** 두 점을 잇는 선이 수평선과 이루는 각(0..90도). 좌우 방향은 상관없다 */
export function tiltDegrees(dx: number, dy: number): number {
  return (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI;
}

export interface ZoneConfig {
  /** 이 거리 이하면 첫 구간. 단위는 화면 세로 길이(1 = 화면 높이만큼 벌림) */
  min: number;
  /** 이 거리 이상이면 마지막 구간 */
  max: number;
  count: number;
  /** 구간 경계를 넘을 때 요구하는 여유(구간 폭 대비 비율). 경계에서 코드가 떨리는 것을 막는다 */
  hysteresis: number;
}

export const DEFAULT_ZONES: ZoneConfig = { min: 0.2, max: 1.6, count: ROOTS.length, hysteresis: 0.2 };

function rawZone(distance: number, cfg: ZoneConfig): number {
  const t = (distance - cfg.min) / (cfg.max - cfg.min);
  return Math.min(cfg.count - 1, Math.max(0, Math.floor(t * cfg.count)));
}

/**
 * 거리 → 구간 번호. prev(직전 구간)가 주어지면 히스테리시스를 적용해,
 * 경계를 hysteresis 만큼 넘어서야 구간이 바뀐다.
 */
export function zoneFor(distance: number, prev: number | null, cfg: ZoneConfig = DEFAULT_ZONES): number {
  const zone = rawZone(distance, cfg);
  if (prev === null || zone === prev) return zone;
  const width = (cfg.max - cfg.min) / cfg.count;
  const margin = width * cfg.hysteresis;
  const lower = cfg.min + prev * width - margin;
  const upper = cfg.min + (prev + 1) * width + margin;
  const clampedLow = prev === 0 ? -Infinity : lower;
  const clampedHigh = prev === cfg.count - 1 ? Infinity : upper;
  return distance >= clampedLow && distance < clampedHigh ? prev : zone;
}
