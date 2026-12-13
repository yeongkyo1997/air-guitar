/** 손 랜드마크 해석: 집기(pinch) 판정, 집은 지점, 손끝. MediaPipe 타입에 의존하지 않는 순수 로직. */

export interface Point { x: number; y: number }

// MediaPipe Hand 랜드마크 번호
const WRIST = 0;
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;

/** 집기 시작/해제 임계값(엄지–검지 거리 ÷ 손 크기). 둘을 다르게 두어 경계에서 깜빡이지 않게 한다 */
export const PINCH_ON = 0.35;
export const PINCH_OFF = 0.55;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function fingertip(landmarks: readonly Point[]): Point {
  return landmarks[INDEX_TIP]!;
}

/** 엄지 끝–검지 끝 거리를 손 크기(손목–중지 뿌리)로 나눈 값. 카메라와의 거리에 관계없이 비교할 수 있다 */
export function pinchRatio(landmarks: readonly Point[]): number {
  const size = dist(landmarks[WRIST]!, landmarks[MIDDLE_MCP]!);
  return size === 0 ? Infinity : dist(landmarks[THUMB_TIP]!, landmarks[INDEX_TIP]!) / size;
}

/** 엄지와 검지로 집은 지점(두 손끝의 중점). 현의 끝을 여기에 건다 */
export function pinchPoint(landmarks: readonly Point[]): Point {
  const t = landmarks[THUMB_TIP]!, i = landmarks[INDEX_TIP]!;
  return { x: (t.x + i.x) / 2, y: (t.y + i.y) / 2 };
}

const PALM = [WRIST, 5, MIDDLE_MCP, 17] as const;

function palmCenter(landmarks: readonly Point[]): Point {
  let x = 0, y = 0;
  for (const i of PALM) { x += landmarks[i]!.x; y += landmarks[i]!.y; }
  return { x: x / PALM.length, y: y / PALM.length };
}

function handSize(landmarks: readonly Point[]): number {
  return dist(landmarks[WRIST]!, landmarks[MIDDLE_MCP]!);
}

/**
 * 박수 감지: 두 손바닥 중심이 멀리 있다가(FAR) 짧은 시간(WINDOW_MS) 안에 가까워지면(NEAR) 박수.
 * 거리는 손 크기 배수라 카메라와의 거리에 관계없다.
 *
 * 놓치기 쉬운 두 경우를 함께 잡는다.
 * - 손이 맞닿는 순간 MediaPipe가 한 손을 놓치는 경우: 빠르게 다가오던(CLOSING 이하) 두 손 중 하나가
 *   LOST_MS 안에 사라지면 박수로 본다. 빠른 박수는 NEAR 거리의 프레임이 아예 안 찍히기도 한다.
 * - 손바닥을 마주 보게 세우면 카메라에선 옆모습이라 엄지·검지 끝이 겹쳐 보인다. 그래서 "집은 손 제외"는
 *   실제 집기 수준(PINCH_ON)에서만 한다. 현 늘리기 시작은 main에서 박수보다 먼저 판정한다.
 */
export class ClapDetector {
  static readonly NEAR = 1.4;
  static readonly FAR = 2.0;
  static readonly CLOSING = 3.0;
  static readonly WINDOW_MS = 800;
  static readonly LOST_MS = 150;
  private lastFarAt = -Infinity;
  private armed = true;
  /** 직전 두 손 프레임: 거리 비율, 시각, 중점, 다가오는 중이었는지 */
  private last: { ratio: number; at: number; mid: Point; closing: boolean } | null = null;

  /**
   * hands: 이번 프레임의 손 랜드마크(정규화 좌표), aspect: 화면 가로/세로.
   * 박수가 일어난 프레임에 두 손바닥 중심의 중점(정규화 좌표)을, 아니면 null을 돌려준다.
   */
  update(now: number, hands: readonly (readonly Point[])[], aspect: number): Point | null {
    if (hands.length < 2) {
      const l = this.last;
      if (l && this.armed && l.closing && l.ratio < ClapDetector.CLOSING
        && now - l.at < ClapDetector.LOST_MS && now - this.lastFarAt < ClapDetector.WINDOW_MS) {
        return this.fire(l.mid);
      }
      return null;
    }
    const [a, b] = hands as [readonly Point[], readonly Point[]];
    if (pinchRatio(a) < PINCH_ON || pinchRatio(b) < PINCH_ON) { this.last = null; return null; }
    const scale = (handSize(a) + handSize(b)) / 2;
    if (scale === 0) return null;
    const pa = palmCenter(a), pb = palmCenter(b);
    const sx = (p: Point) => ({ x: p.x * aspect, y: p.y });
    const ratio = dist(sx(pa), sx(pb)) / scale;
    const mid = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
    const closing = this.last !== null && now - this.last.at < ClapDetector.LOST_MS && ratio < this.last.ratio;
    this.last = { ratio, at: now, mid, closing };
    if (ratio > ClapDetector.FAR) { this.lastFarAt = now; this.armed = true; }
    if (ratio < ClapDetector.NEAR && this.armed && now - this.lastFarAt < ClapDetector.WINDOW_MS) return this.fire(mid);
    return null;
  }

  private fire(at: Point): Point {
    this.armed = false; // 손을 다시 벌릴 때까지 한 번만
    this.last = null;
    return at;
  }
}

/**
 * 정규화 좌표(0..1) 두 점 사이 거리를 세로 길이 단위로 잰다.
 * x에 aspect(가로/세로)를 곱해 화면 비율이 달라도 같은 물리적 간격이 같은 값이 된다.
 */
export function spread(a: Point, b: Point, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

/** 지수 이동 평균. 랜드마크 떨림을 줄인다. */
export class Smoother {
  private value: number | null = null;
  constructor(private readonly alpha: number) {}
  next(sample: number): number {
    this.value = this.value === null ? sample : this.value + this.alpha * (sample - this.value);
    return this.value;
  }
  reset(): void { this.value = null; }
}
