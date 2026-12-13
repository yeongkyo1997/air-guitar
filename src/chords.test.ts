import { describe, expect, it } from 'vitest';
import { chordAt, DEFAULT_ZONES, fromFrets, qualityFor, ROOTS, tiltDegrees, zoneFor } from './chords';

describe('fromFrets', () => {
  it('개방 E 코드를 MIDI 음으로 바꾼다', () => {
    expect(fromFrets('E', '022100').strings).toEqual([40, 47, 52, 56, 59, 64]);
  });
  it('F 바레 코드', () => {
    expect(fromFrets('F', '133211').strings).toEqual([41, 48, 53, 57, 60, 65]);
  });
  it('x는 치지 않는 줄이다', () => {
    expect(fromFrets('C', 'x32010').strings[0]).toBeNull();
  });
});

describe('zoneFor', () => {
  const width = (DEFAULT_ZONES.max - DEFAULT_ZONES.min) / DEFAULT_ZONES.count;
  const center = (z: number) => DEFAULT_ZONES.min + (z + 0.5) * width;

  it('손을 붙이면 첫 코드, 끝까지 벌리면 마지막 코드', () => {
    expect(zoneFor(0, null)).toBe(0);
    expect(zoneFor(5, null)).toBe(ROOTS.length - 1);
  });

  it('구간 가운데는 그 구간이다', () => {
    for (let z = 0; z < DEFAULT_ZONES.count; z++) expect(zoneFor(center(z), null)).toBe(z);
  });

  it('경계를 살짝 넘는 정도로는 코드가 바뀌지 않는다', () => {
    const boundary = DEFAULT_ZONES.min + width;
    expect(zoneFor(boundary + width * 0.05, 0)).toBe(0);
    expect(zoneFor(boundary + width * 0.5, 0)).toBe(1);
  });
});

describe('chordAt', () => {
  const frets = (root: number, q: 'major' | 'minor') => chordAt(root, q).strings.map((m, i) => (m === null ? 'x' : m - [40, 45, 50, 55, 59, 64][i]!)).join(',');
  it('12근음 × 장·단조 24개 코드가 모두 만들어진다', () => {
    const names = ROOTS.flatMap((_, r) => [chordAt(r, 'major').name, chordAt(r, 'minor').name]);
    expect(new Set(names).size).toBe(24);
  });
  it('개방현 코드가 있으면 그것을 쓴다', () => {
    expect(frets(0, 'major')).toBe('x,3,2,0,1,0');
    expect(frets(9, 'minor')).toBe('x,0,2,2,1,0');
  });
  it('없으면 더 낮은 프렛의 바레 코드', () => {
    expect(frets(5, 'major')).toBe('1,3,3,2,1,1'); // F: E 모양 1프렛
    expect(frets(1, 'major')).toBe('x,4,6,6,6,4'); // C#: A 모양 4프렛
    expect(frets(11, 'minor')).toBe('x,2,4,4,3,2'); // Bm: A 모양 2프렛
    expect(frets(7, 'minor')).toBe('3,5,5,3,3,3'); // Gm: E 모양 3프렛
  });
});

describe('qualityFor', () => {
  it('수평이면 장조, 충분히 기울이면 단조', () => {
    expect(qualityFor(5, null)).toBe('major');
    expect(qualityFor(30, null)).toBe('minor');
  });
  it('경계 근처에서는 직전 값을 유지한다', () => {
    expect(qualityFor(18, 'major')).toBe('major');
    expect(qualityFor(18, 'minor')).toBe('minor');
  });
  it('기울기는 좌우·위아래 방향과 상관없다', () => {
    expect(tiltDegrees(10, 10)).toBeCloseTo(45);
    expect(tiltDegrees(-10, 10)).toBeCloseTo(45);
    expect(tiltDegrees(10, -10)).toBeCloseTo(45);
  });
});
