import { describe, expect, it } from 'vitest';
import { ClapDetector, pinchPoint, pinchRatio, Smoother, spread, type Point } from './gesture';

/** 손목(0,0)–중지 뿌리(0,-0.1)로 손 크기 0.1, 엄지·검지 끝 위치만 지정한 가짜 손 */
function hand(thumb: Point, index: Point): Point[] {
  const pts: Point[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  pts[9] = { x: 0, y: -0.1 };
  pts[4] = thumb;
  pts[8] = index;
  return pts;
}

describe('pinch', () => {
  it('엄지와 검지가 붙으면 비율이 작고, 벌어지면 크다', () => {
    expect(pinchRatio(hand({ x: 0.1, y: 0 }, { x: 0.11, y: 0 }))).toBeCloseTo(0.1);
    expect(pinchRatio(hand({ x: 0.1, y: 0 }, { x: 0.2, y: 0 }))).toBeCloseTo(1);
  });
  it('집은 지점은 엄지 끝과 검지 끝의 중점', () => {
    expect(pinchPoint(hand({ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }))).toEqual({ x: 0.2, y: 0.30000000000000004 });
  });
});

describe('spread', () => {
  it('세로 길이 단위로 잰다', () => {
    expect(spread({ x: 0.5, y: 0.2 }, { x: 0.5, y: 0.8 }, 16 / 9)).toBeCloseTo(0.6);
    expect(spread({ x: 0.2, y: 0.5 }, { x: 0.8, y: 0.5 }, 16 / 9)).toBeCloseTo(0.6 * (16 / 9));
  });
});

/** 손바닥 중심이 (cx, cy)이고 크기 0.1인 편 손(엄지·검지 벌어짐) */
function openHand(cx: number, cy: number): Point[] {
  const pts: Point[] = Array.from({ length: 21 }, () => ({ x: cx, y: cy }));
  pts[0] = { x: cx, y: cy + 0.05 };
  pts[9] = { x: cx, y: cy - 0.05 };
  pts[4] = { x: cx - 0.05, y: cy };
  pts[8] = { x: cx + 0.05, y: cy - 0.1 };
  return pts;
}

describe('ClapDetector', () => {
  it('벌린 손이 빠르게 모이면 박수, 다시 벌리기 전엔 한 번만', () => {
    const c = new ClapDetector();
    expect(c.update(0, [openHand(0.2, 0.5), openHand(0.8, 0.5)], 1)).toBeNull();
    const at = c.update(200, [openHand(0.45, 0.5), openHand(0.55, 0.5)], 1);
    expect(at?.x).toBeCloseTo(0.5);
    expect(c.update(230, [openHand(0.46, 0.5), openHand(0.54, 0.5)], 1)).toBeNull();
  });
  it('천천히 모으면 박수가 아니다', () => {
    const c = new ClapDetector();
    c.update(0, [openHand(0.2, 0.5), openHand(0.8, 0.5)], 1);
    expect(c.update(2000, [openHand(0.45, 0.5), openHand(0.55, 0.5)], 1)).toBeNull();
  });
  it('시간 안이라도 접근 속도가 느리면 박수가 아니다', () => {
    const c = new ClapDetector();
    c.update(0, [openHand(0.37, 0.5), openHand(0.63, 0.5)], 1); // 2.6배
    expect(c.update(450, [openHand(0.44, 0.5), openHand(0.56, 0.5)], 1)).toBeNull(); // 1.2배, 초당 약 3배
  });
  it('위아래로 지나가며 가까워지는 건(현 치기) 박수가 아니다', () => {
    const c = new ClapDetector();
    c.update(0, [openHand(0.5, 0.2), openHand(0.5, 0.8)], 1);
    expect(c.update(150, [openHand(0.5, 0.44), openHand(0.5, 0.56)], 1)).toBeNull();
  });
  it('맞닿는 순간 한 손을 놓쳐도, 빠르게 다가오던 중이면 박수', () => {
    const c = new ClapDetector();
    c.update(0, [openHand(0.2, 0.5), openHand(0.8, 0.5)], 1);
    c.update(33, [openHand(0.3, 0.5), openHand(0.7, 0.5)], 1);
    expect(c.update(66, [openHand(0.38, 0.5), openHand(0.62, 0.5)], 1)).toBeNull();
    expect(c.update(99, [openHand(0.5, 0.5)], 1)?.x).toBeCloseTo(0.5);
  });
  it('한 손이 그냥 화면 밖으로 나가는 건 박수가 아니다', () => {
    const c = new ClapDetector();
    c.update(0, [openHand(0.2, 0.5), openHand(0.8, 0.5)], 1);
    c.update(33, [openHand(0.2, 0.5), openHand(0.85, 0.5)], 1);
    expect(c.update(66, [openHand(0.2, 0.5)], 1)).toBeNull();
  });
  it('옆모습이라 엄지·검지가 가까워 보이는 손도 박수로 인식', () => {
    const c = new ClapDetector();
    const edgeOn = (cx: number) => { const h = openHand(cx, 0.5); h[4] = { x: h[8]!.x - 0.045, y: h[8]!.y }; return h; };
    c.update(0, [edgeOn(0.2), edgeOn(0.8)], 1);
    expect(c.update(200, [edgeOn(0.45), edgeOn(0.55)], 1)).not.toBeNull();
  });
  it('집은 손(현을 늘리는 중)은 박수가 아니다', () => {
    const c = new ClapDetector();
    const pinched = (cx: number) => { const h = openHand(cx, 0.5); h[4] = h[8]!; return h; };
    c.update(0, [pinched(0.2), pinched(0.8)], 1);
    expect(c.update(200, [pinched(0.45), pinched(0.55)], 1)).toBeNull();
  });
});

describe('Smoother', () => {
  it('첫 값은 그대로, 이후는 천천히 따라간다', () => {
    const s = new Smoother(0.5);
    expect(s.next(1)).toBe(1);
    expect(s.next(0)).toBe(0.5);
  });
});
