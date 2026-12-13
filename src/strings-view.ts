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

  /** look: 늘리는 중 장조(파랑) / 늘리는 중 단조(보라) / 고정된 현 */
  draw(g: CanvasRenderingContext2D, line: Segment, look: 'stretching' | 'minor' | 'fixed', now: number): void {
    const dx = line.b.x - line.a.x, dy = line.b.y - line.a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const nx = -dy / len, ny = dx / len;
    const amp = this.vib ? amplitude(this.vib, now) : 0;
    const phase = this.vib ? Math.sin((2 * Math.PI * VISUAL_HZ * (now - this.vib.start)) / 1000) : 0;
    g.lineCap = 'round';
    g.strokeStyle = amp > 0.5 ? '#ffd27a' : look === 'stretching' ? '#9fd3ff' : look === 'minor' ? '#c9a7ff' : '#e8e8e8';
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

/**
 * 현 가운데 위쪽에 코드 이름표를 그린다. 떨림과 상관없이 제자리에 둔다.
 * 캔버스가 CSS로 좌우 반전(거울 모드)되어 보이므로 글자는 다시 뒤집어 그려야 바로 읽힌다.
 */
export function drawLabel(g: CanvasRenderingContext2D, line: Segment, text: string, accent: string): void {
  const dx = line.b.x - line.a.x, dy = line.b.y - line.a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  // 현에 수직인 방향 중 화면 위쪽을 향하는 쪽
  let nx = -dy / len, ny = dx / len;
  if (ny > 0) { nx = -nx; ny = -ny; }
  g.save();
  g.font = '700 28px system-ui, sans-serif';
  const w = g.measureText(text).width + 24, h = 40;
  // 이름표 상자가 기울어진 현에 겹치지 않을 만큼 띄운다(상자 꼭짓점이 현에서 18px 이상 떨어지도록)
  const offset = (w / 2) * Math.abs(nx) + (h / 2) * Math.abs(ny) + 18;
  const x = (line.a.x + line.b.x) / 2 + nx * offset;
  const y = (line.a.y + line.b.y) / 2 + ny * offset;
  g.translate(x, y);
  g.scale(-1, 1);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0, 0, 0, 0.6)';
  g.beginPath();
  g.roundRect(-w / 2, -h / 2, w, h, h / 2);
  g.fill();
  g.strokeStyle = accent;
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#fff';
  g.fillText(text, 0, 1);
  g.restore();
}

function amplitude(v: Vibration, now: number): number {
  const t = now - v.start;
  if (t < 0) return 0;
  return v.amp * Math.exp(-t / v.decay);
}
