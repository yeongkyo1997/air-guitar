/** 박수 시각 효과: 충격파 고리, 불꽃 입자, 화면 섬광, 그리고 고정돼 있던 현이 가운데서 끊어져 떨어지는 모션. */
import type { Segment } from './fretboard';
import type { Point } from './gesture';

const RING_MS = 500;
const SPARK_MS = 650;
const FLASH_MS = 180;
const SNAP_MS = 700;
/** 움직임 줄이기 설정이면 화면 전체 섬광은 생략한다 */
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Spark { x: number; y: number; vx: number; vy: number }
interface Burst { at: Point; start: number; sparks: Spark[] }
interface Snapped { line: Segment; start: number; spin: number }

export class Effects {
  private bursts: Burst[] = [];
  private snapped: Snapped[] = [];

  /** at: 박수 위치(픽셀). scale: 화면 높이(입자 속도 기준) */
  clap(at: Point, now: number, scale: number): void {
    const sparks = Array.from({ length: 28 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = scale * (0.4 + Math.random() * 0.6); // 초당 px
      return { x: at.x, y: at.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
    });
    this.bursts.push({ at, start: now, sparks });
  }

  /** 사라지는 현들을 넘겨받아 끊어지는 애니메이션으로 보여준다 */
  snap(lines: readonly Segment[], now: number): void {
    for (const line of lines) this.snapped.push({ line, start: now, spin: (Math.random() - 0.5) * 2 });
  }

  draw(g: CanvasRenderingContext2D, now: number): void {
    this.bursts = this.bursts.filter((b) => now - b.start < SPARK_MS);
    this.snapped = this.snapped.filter((s) => now - s.start < SNAP_MS);
    const { width, height } = g.canvas;

    for (const b of this.bursts) {
      const t = now - b.start;
      if (t < FLASH_MS && !reduceMotion) {
        g.fillStyle = `rgba(255, 240, 210, ${0.35 * (1 - t / FLASH_MS)})`;
        g.fillRect(0, 0, width, height);
      }
      if (t < RING_MS) {
        const p = t / RING_MS;
        const ease = 1 - (1 - p) ** 3;
        for (const [k, color] of [[1, '255, 210, 122'], [0.6, '255, 255, 255']] as const) {
          g.strokeStyle = `rgba(${color}, ${1 - p})`;
          g.lineWidth = 10 * (1 - p) + 1;
          g.beginPath();
          g.arc(b.at.x, b.at.y, ease * height * 0.35 * k, 0, Math.PI * 2);
          g.stroke();
        }
      }
      const sec = t / 1000;
      const life = 1 - t / SPARK_MS;
      g.fillStyle = `rgba(255, 220, 140, ${life})`;
      for (const s of b.sparks) {
        // 공기 저항으로 느려지는 궤적
        const d = (1 - Math.exp(-4 * sec)) / 4;
        const x = s.x + s.vx * d, y = s.y + s.vy * d + 300 * sec * sec;
        g.beginPath();
        g.arc(x, y, 4 * life + 1, 0, Math.PI * 2);
        g.fill();
      }
    }

    // 끊어진 현: 가운데서 두 동강 나 양 끝을 축으로 처지며 떨어지고 흐려진다
    for (const s of this.snapped) {
      const p = (now - s.start) / SNAP_MS;
      const mid = { x: (s.line.a.x + s.line.b.x) / 2, y: (s.line.a.y + s.line.b.y) / 2 };
      const drop = height * 0.25 * p * p;
      g.strokeStyle = `rgba(232, 232, 232, ${1 - p})`;
      g.lineWidth = 4;
      g.lineCap = 'round';
      for (const end of [s.line.a, s.line.b]) {
        const swing = s.spin * p * 0.6;
        const dx = mid.x - end.x, dy = mid.y - end.y;
        const tip = {
          x: end.x + dx * Math.cos(swing) - dy * Math.sin(swing),
          y: end.y + dx * Math.sin(swing) + dy * Math.cos(swing) + drop,
        };
        g.beginPath();
        g.moveTo(end.x, end.y + drop * 0.3);
        // 끊어진 쪽 끝이 출렁이도록 2차 곡선
        g.quadraticCurveTo((end.x + tip.x) / 2, (end.y + tip.y) / 2 + drop * 0.6, tip.x, tip.y);
        g.stroke();
      }
    }
  }
}
