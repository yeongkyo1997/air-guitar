/** 현 한 줄을 그리고, 치면 감쇠하며 떨리는 모션을 보여준다. */
import type { Segment } from './fretboard';

/** 떨림 감쇠 시간 상수(ms). 소리의 Karplus-Strong 감쇠와 비슷하게 맞춘다 */
const DECAY_MS = 700;
const MUTE_DECAY_MS = 60;
const MAX_AMP = 18;
/** 눈에 보이는 속도로 낮춘 떨림 주파수(Hz) */
const VISUAL_HZ = 11;

interface Vibration { start: number; decay: number; amp: number }

export class StringView {
  private vib: Vibration | null = null;

  pluck(now: number): void {
    this.vib = { start: now, decay: DECAY_MS, amp: MAX_AMP };
  }

  /** 현을 빠르게 멈춘다(뮤트). 현재 진폭에서 짧게 감쇠시킨다. */
  mute(now: number): void {
    if (this.vib) this.vib = { start: now, decay: MUTE_DECAY_MS, amp: amplitude(this.vib, now) };
  }

  /** stretching: 늘리는 중(파란색), 아니면 고정된 현 */
  draw(g: CanvasRenderingContext2D, line: Segment, stretching: boolean, now: number): void {
    const dx = line.b.x - line.a.x, dy = line.b.y - line.a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const nx = -dy / len, ny = dx / len;
    const amp = this.vib ? amplitude(this.vib, now) : 0;
    const phase = this.vib ? Math.sin((2 * Math.PI * VISUAL_HZ * (now - this.vib.start)) / 1000) : 0;
    g.lineCap = 'round';
    g.strokeStyle = amp > 0.5 ? '#ffd27a' : stretching ? '#9fd3ff' : '#e8e8e8';
    g.lineWidth = 4;
    g.beginPath();
    const segments = 40;
    for (let k = 0; k <= segments; k++) {
      const t = k / segments;
      // 양 끝이 고정된 정상파 모양
      const disp = amp * phase * Math.sin(Math.PI * t);
      const x = line.a.x + dx * t + nx * disp;
      const y = line.a.y + dy * t + ny * disp;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
}

function amplitude(v: Vibration, now: number): number {
  const t = now - v.start;
  if (t < 0) return 0;
  return v.amp * Math.exp(-t / v.decay);
}
