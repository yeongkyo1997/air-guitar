import { describe, expect, it } from 'vitest';
import { CHORDS, DEFAULT_ZONES, fromFrets, zoneFor } from './chords';

describe('fromFrets', () => {
  it('개방 E 코드를 MIDI 음으로 바꾼다', () => {
    expect(fromFrets('E', '022100').strings).toEqual([40, 47, 52, 56, 59, 64]);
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
    expect(zoneFor(5, null)).toBe(CHORDS.length - 1);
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
