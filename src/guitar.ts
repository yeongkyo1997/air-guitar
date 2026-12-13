import type { Chord } from './chords';
/** Karplus-Strong 현 합성 + 오버드라이브 체인으로 일렉기타 코드 소리를 낸다. */

const DURATION_S = 3;

function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** 한 음의 Karplus-Strong 파형을 미리 만든다(노이즈 버스트 → 지연선 + 저역 통과 평균). */
function pluck(ctx: BaseAudioContext, midi: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.floor(rate * DURATION_S), rate);
  const out = buffer.getChannelData(0);
  const period = Math.round(rate / midiToHz(midi));
  const line = new Float32Array(period);
  for (let i = 0; i < period; i++) line[i] = Math.random() * 2 - 1;
  const decay = 0.996;
  let idx = 0;
  for (let n = 0; n < out.length; n++) {
    const next = (idx + 1) % period;
    const sample = line[idx]!;
    out[n] = sample;
    line[idx] = decay * 0.5 * (sample + line[next]!);
    idx = next;
  }
  return buffer;
}

function overdriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(amount * x);
  }
  return curve;
}

export class Guitar {
  private readonly cache = new Map<number, AudioBuffer>();
  private readonly input: GainNode;
  private readonly voices = new Set<{ src: AudioBufferSourceNode; gain: GainNode }>();
  private down = true;

  constructor(private readonly ctx: AudioContext) {
    this.input = ctx.createGain();
    const drive = ctx.createWaveShaper();
    drive.curve = overdriveCurve(6);
    drive.oversample = '4x';
    // 기타 캐비닛 흉내: 고역을 깎아 디스토션의 거친 소리를 다듬는다
    const cab = ctx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.value = 4500;
    const master = ctx.createGain();
    master.gain.value = 0.35;
    this.input.connect(drive).connect(cab).connect(master).connect(ctx.destination);
  }

  private buffer(midi: number): AudioBuffer {
    let b = this.cache.get(midi);
    if (!b) { b = pluck(this.ctx, midi); this.cache.set(midi, b); }
    return b;
  }

  /** 이전 소리를 짧게 끊고 코드를 스트럼한다. 다운/업 스트로크를 번갈아 한다. */
  strum(chord: Chord, spreadMs = 12): void {
    this.mute(0.03);
    const notes = chord.strings.filter((m): m is number => m !== null);
    const order = this.down ? notes : [...notes].reverse();
    this.down = !this.down;
    const t0 = this.ctx.currentTime + 0.01;
    order.forEach((midi, i) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffer(midi);
      const gain = this.ctx.createGain();
      gain.gain.value = 0.5;
      src.connect(gain).connect(this.input);
      src.start(t0 + (i * spreadMs) / 1000);
      const voice = { src, gain };
      this.voices.add(voice);
      src.onended = () => this.voices.delete(voice);
    });
  }

  /** 울리는 줄을 손바닥으로 누르듯 빠르게 줄인다. */
  mute(releaseS = 0.08): void {
    const now = this.ctx.currentTime;
    for (const { src, gain } of this.voices) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + releaseS);
      src.stop(now + releaseS + 0.01);
    }
    this.voices.clear();
  }
}
