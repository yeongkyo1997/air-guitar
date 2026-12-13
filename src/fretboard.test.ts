import { describe, expect, it } from 'vitest';
import { crosses, matchPrevious } from './fretboard';

// 가로로 놓인 길이 1000px 현
const string = { a: { x: 0, y: 500 }, b: { x: 1000, y: 500 } };

describe('crosses', () => {
  it('손끝이 현을 위아래 어느 방향으로든 가로지르면 친 것이다', () => {
    expect(crosses({ x: 500, y: 450 }, { x: 500, y: 550 }, string)).toBe(true);
    expect(crosses({ x: 500, y: 550 }, { x: 500, y: 450 }, string)).toBe(true);
  });
  it('현 한쪽에서만 움직이면 안 친다', () => {
    expect(crosses({ x: 400, y: 450 }, { x: 600, y: 490 }, string)).toBe(false);
  });
  it('현 끝(손을 떼는 자리) 근처나 현 바깥에서의 교차는 무시한다', () => {
    expect(crosses({ x: 20, y: 450 }, { x: 20, y: 550 }, string)).toBe(false);
    expect(crosses({ x: 1200, y: 450 }, { x: 1200, y: 550 }, string)).toBe(false);
  });
});

describe('matchPrevious', () => {
  it('손 순서가 바뀌어도 가까운 직전 위치와 짝짓는다', () => {
    const prev = [{ x: 0, y: 0 }, { x: 500, y: 0 }];
    expect(matchPrevious(prev, [{ x: 505, y: 0 }, { x: 3, y: 0 }], 100)).toEqual([prev[1], prev[0]]);
  });
  it('너무 멀리 튄 점은 짝이 없다', () => {
    expect(matchPrevious([{ x: 0, y: 0 }], [{ x: 400, y: 0 }], 100)).toEqual([null]);
  });
});
