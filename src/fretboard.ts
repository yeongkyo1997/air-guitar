/** 고정된 현(선분 하나)의 판정: 손끝이 현을 가로질렀는지. 픽셀 좌표 기준 순수 로직. */
import type { Point } from './gesture';

export interface Segment { a: Point; b: Point }

/** 점이 선분의 어느 쪽에 있는지(부호 있는 거리) */
function side(p: Point, s: Segment): number {
  const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
  return (dx * (p.y - s.a.y) - dy * (p.x - s.a.x)) / (Math.hypot(dx, dy) || 1);
}

/**
 * 손끝이 prev → cur로 움직이는 동안 현을 가로질렀는지.
 * 현 양 끝 margin(길이 비율) 안쪽에서의 교차만 센다. 끝점은 손을 떼는 자리라 오작동이 잦다.
 */
export function crosses(prev: Point, cur: Point, string: Segment, margin = 0.08): boolean {
  const d0 = side(prev, string), d1 = side(cur, string);
  if (d0 === 0 || d0 * d1 >= 0) return false;
  const u = d0 / (d0 - d1);
  const p = { x: prev.x + (cur.x - prev.x) * u, y: prev.y + (cur.y - prev.y) * u };
  const dx = string.b.x - string.a.x, dy = string.b.y - string.a.y;
  const t = ((p.x - string.a.x) * dx + (p.y - string.a.y) * dy) / (dx * dx + dy * dy || 1);
  return t >= margin && t <= 1 - margin;
}

/**
 * MediaPipe는 손 순서를 프레임마다 보장하지 않는다.
 * 지금 손끝 각각에 대해, maxJump 안에서 가장 가까운 직전 손끝을 짝지어 준다(없으면 null).
 */
export function matchPrevious(prev: readonly Point[], cur: readonly Point[], maxJump: number): (Point | null)[] {
  const used = new Set<number>();
  return cur.map((c) => {
    let best = -1, bestD = maxJump;
    prev.forEach((p, i) => {
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (!used.has(i) && d < bestD) { best = i; bestD = d; }
    });
    if (best < 0) return null;
    used.add(best);
    return prev[best]!;
  });
}
