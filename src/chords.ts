/** 기타 코드 정의와 "손 사이 거리 → 코드 구간" 매핑. 순수 로직만 둔다(테스트 대상). */

export interface Chord {
  name: string;
  /** 6번줄(저음 E)부터 1번줄까지의 MIDI 음. null = 치지 않는 줄 */
  strings: readonly (number | null)[];
}

// 표준 튜닝 개방현: E2 A2 D3 G3 B3 E4
const OPEN = [40, 45, 50, 55, 59, 64] as const;

/** 프렛 표기("x32010")를 MIDI 음 배열로 바꾼다. */
export function fromFrets(name: string, frets: string): Chord {
  if (frets.length !== 6) throw new Error(`${name}: 프렛 표기는 6글자여야 합니다`);
  const strings = [...frets].map((f, i) => (f === 'x' ? null : OPEN[i]! + Number.parseInt(f, 10)));
  return { name, strings };
}

/** 거리가 짧은 구간부터 긴 구간 순서. */
export const CHORDS: readonly Chord[] = [
  fromFrets('E', '022100'),
  fromFrets('A', 'x02220'),
  fromFrets('D', 'xx0232'),
  fromFrets('G', '320003'),
  fromFrets('C', 'x32010'),
];

export interface ZoneConfig {
  /** 이 거리 이하면 첫 구간. 단위는 화면 세로 길이(1 = 화면 높이만큼 벌림) */
  min: number;
  /** 이 거리 이상이면 마지막 구간 */
  max: number;
  count: number;
  /** 구간 경계를 넘을 때 요구하는 여유(구간 폭 대비 비율). 경계에서 코드가 떨리는 것을 막는다 */
  hysteresis: number;
}

export const DEFAULT_ZONES: ZoneConfig = { min: 0.2, max: 1.2, count: CHORDS.length, hysteresis: 0.2 };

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
