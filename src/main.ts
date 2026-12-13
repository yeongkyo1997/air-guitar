import { chordAt, qualityFor, ROOTS, tiltDegrees, zoneFor, type Chord, type Quality } from './chords';
import { crosses, matchPrevious, type Segment } from './fretboard';
import { ClapDetector, fingertip, PINCH_OFF, PINCH_ON, pinchPoint, pinchRatio, Smoother, spread, type Point } from './gesture';
import { playClap } from './clap-sound';
import { Effects } from './effects';
import { Guitar } from './guitar';
import { createHandTracker, detectHands } from './hands';
import { drawLabel, StringView } from './strings-view';

const video = document.querySelector<HTMLVideoElement>('#video')!;
const canvas = document.querySelector<HTMLCanvasElement>('#overlay')!;
const startBtn = document.querySelector<HTMLButtonElement>('#start')!;
const introEl = document.querySelector<HTMLDivElement>('#intro')!;
const stepEls = [...document.querySelectorAll<HTMLLIElement>('#steps li')];
const chordEl = document.querySelector<HTMLDivElement>('#chord')!;
const zonesEl = document.querySelector<HTMLDivElement>('#zones')!;
const statusEl = document.querySelector<HTMLParagraphElement>('#status')!;
const g = canvas.getContext('2d')!;

zonesEl.innerHTML = ROOTS.map((r) => `<span>${r}</span>`).join('');
const zoneEls = [...zonesEl.children] as HTMLElement[];

/** 늘리는 중 손이 잠깐 안 잡혀도 바로 고정하지 않도록 둔 유예 시간 */
const LOST_GRACE_MS = 250;
/** 고정 직후 손을 펴는 동작이 현을 건드리지 않도록 그 현의 연주를 막는 시간 */
const FIX_SETTLE_MS = 400;
/** 같은 현을 연속으로 칠 수 있는 최소 간격. 손끝 떨림으로 여러 번 울리는 것을 막는다 */
const RETRIGGER_MS = 120;

/** 고정된 현. 각자 늘렸을 때의 길이로 정해진 코드를 가진다 */
interface FixedString { line: Segment; root: number; chord: Chord; since: number; lastPluck: number; view: StringView }
/** 지금 늘리는 중인 현 */
/** zone = 근음(현 길이), quality = 장·단조(현 기울기) */
interface Stretch { a: Point; b: Point; zone: number | null; quality: Quality | null; lastSeen: number; view: StringView }

type Step = 'pinch' | 'fix' | 'strike' | 'clap';

function showStatus(text: string, error = false): void {
  statusEl.hidden = false;
  statusEl.textContent = text;
  statusEl.classList.toggle('error', error);
}

function setStep(step: Step | null): void {
  for (const el of stepEls) el.classList.toggle('active', el.dataset.step === step);
}

/** 시작 실패 원인을 사용자가 고칠 수 있는 말로 바꾼다 */
function startError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError') return '카메라 권한이 막혀 있어요. 주소창의 카메라 아이콘에서 허용한 뒤 다시 시작하세요.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return '사용할 수 있는 카메라를 찾지 못했어요. 웹캠을 연결한 뒤 다시 시작하세요.';
  if (name === 'NotReadableError') return '다른 앱이 카메라를 쓰고 있어요. 그 앱을 닫고 다시 시작하세요.';
  return '손 추적을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시작하세요.';
}

startBtn.addEventListener('click', async () => {
  startBtn.disabled = true;
  startBtn.textContent = '불러오는 중…';
  statusEl.hidden = true;
  try {
    // AudioContext는 사용자 클릭 안에서 만들어야 브라우저가 소리를 허용한다
    const audio = new AudioContext();
    const [stream, tracker] = await Promise.all([
      navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } }),
      createHandTracker(),
    ]);
    video.srcObject = stream;
    await video.play();
    introEl.remove();
    run(tracker, audio, new Guitar(audio));
  } catch (err) {
    console.error(err);
    showStatus(startError(err), true);
    startBtn.disabled = false;
    startBtn.textContent = '다시 시작';
  }
});

/**
 * 양손 엄지·검지로 집기 → 집은 두 지점 사이에 새 현이 늘어나고 길이로 코드가 정해짐
 * → 한 손이라도 엄지·검지를 벌리면 그 자리에 고정(여러 개 쌓임) → 손끝으로 가로지르면 그 현의 코드가 울림
 * → 박수를 치면 모든 현이 사라짐
 */
function run(tracker: Awaited<ReturnType<typeof createHandTracker>>, audio: AudioContext, guitar: Guitar): void {
  const smoother = new Smoother(0.35);
  const clap = new ClapDetector();
  const effects = new Effects();
  let fixed: FixedString[] = [];
  let stretch: Stretch | null = null;
  let hands: Point[][] = [];
  let prevTips: Point[] = [];
  let lastVideoTime = -1;

  const hint = () => {
    if (stretch) {
      showStatus('길이로 근음, 기울기로 장·단조를 고르고 엄지와 검지를 벌려 고정하세요');
      setStep('fix');
    } else if (fixed.length === 0) {
      showStatus('양손 엄지와 검지로 현을 집어서 늘리세요');
      setStep('pinch');
    } else {
      showStatus('손끝으로 현을 치세요 · 다시 집으면 현이 늘고, 박수를 치면 모두 지워집니다');
      setStep('strike');
    }
  };
  hint();

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const W = video.videoWidth, H = video.videoHeight;
    const px = (p: Point): Point => ({ x: p.x * W, y: p.y * H });
    // 떨림 애니메이션은 매 프레임 그리고, 손 추적·판정은 새 비디오 프레임이 있을 때만 한다
    if (video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      hands = detectHands(tracker, video, now);
      update(now, px, W / H);
    }
    draw(hands.map((h) => px(fingertip(h))), now);
  };

  function update(now: number, px: (p: Point) => Point, aspect: number): void {
    const ratios = hands.map(pinchRatio);

    if (stretch) {
      const released = hands.some((_, i) => ratios[i]! > PINCH_OFF);
      const lost = hands.length < 2 && now - stretch.lastSeen > LOST_GRACE_MS;
      if (released || lost) {
        if (stretch.zone !== null && stretch.quality !== null) {
          fixed.push({ line: { a: stretch.a, b: stretch.b }, root: stretch.zone, chord: chordAt(stretch.zone, stretch.quality), since: now, lastPluck: -Infinity, view: stretch.view });
        }
        stretch = null;
        prevTips = [];
        hint();
        return;
      }
      if (hands.length < 2) return;
      const a = px(pinchPoint(hands[0]!)), b = px(pinchPoint(hands[1]!));
      const zone = zoneFor(smoother.next(spread(a, b, 1) / video.videoHeight), stretch.zone);
      const quality = qualityFor(tiltDegrees(b.x - a.x, b.y - a.y), stretch.quality);
      if (zone !== stretch.zone || quality !== stretch.quality) render(zone, chordAt(zone, quality));
      stretch = { ...stretch, a, b, zone, quality, lastSeen: now };
      return;
    }

    if (hands.length >= 2 && ratios.every((r) => r < PINCH_ON)) {
      smoother.reset();
      stretch = { a: px(pinchPoint(hands[0]!)), b: px(pinchPoint(hands[1]!)), zone: null, quality: null, lastSeen: now, view: new StringView() };
      hint();
      return;
    }

    const clapAt = clap.update(now, hands, aspect);
    if (clapAt) {
      playClap(audio);
      effects.clap(px(clapAt), now, video.videoHeight);
      if (fixed.length > 0) {
        guitar.mute();
        effects.snap(fixed.map((s) => s.line), now);
        fixed = [];
        render(null, null);
        hint();
      }
      prevTips = [];
      return;
    }

    play(now, px);
  }

  function play(now: number, px: (p: Point) => Point): void {
    const tips = hands.map((h) => px(fingertip(h)));
    const prev = matchPrevious(prevTips, tips, 0.25 * video.videoHeight);
    prevTips = tips;
    // 한 프레임에 여러 현을 가로질러도 코드는 하나만 친다(뒤에 만든 현 우선)
    for (let k = fixed.length - 1; k >= 0; k--) {
      const s = fixed[k]!;
      if (now - s.since < FIX_SETTLE_MS || now - s.lastPluck < RETRIGGER_MS) continue;
      if (!tips.some((tip, i) => prev[i] && crosses(prev[i], tip, s.line))) continue;
      s.lastPluck = now;
      guitar.strum(s.chord);
      s.view.pluck(now);
      render(s.root, s.chord);
      return;
    }
  }

  function draw(tips: Point[], now: number): void {
    if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
    if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of fixed) {
      s.view.draw(g, s.line, 'fixed', now);
      dots(s.line, '#aaa', 7);
      drawLabel(g, s.line, s.chord.name, '#e8e8e8');
    }
    if (stretch) {
      const line = { a: stretch.a, b: stretch.b };
      const minor = stretch.quality === 'minor';
      stretch.view.draw(g, line, minor ? 'minor' : 'stretching', now);
      if (stretch.zone !== null && stretch.quality !== null) {
        drawLabel(g, line, chordAt(stretch.zone, stretch.quality).name, minor ? '#c9a7ff' : '#9fd3ff');
      }
      dots(line, '#9fd3ff', 12);
    }
    effects.draw(g, now);
    g.fillStyle = '#c0392b';
    for (const t of tips) { g.beginPath(); g.arc(t.x, t.y, 9, 0, Math.PI * 2); g.fill(); }
  }

  function dots(line: Segment, color: string, r: number): void {
    g.fillStyle = color;
    for (const p of [line.a, line.b]) { g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill(); }
  }

  requestAnimationFrame(frame);
}

function render(zone: number | null, chord: Chord | null): void {
  chordEl.textContent = chord?.name ?? '';
  zoneEls.forEach((el, i) => el.classList.toggle('active', i === zone));
}
