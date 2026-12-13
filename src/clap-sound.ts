/**
 * 합성 박수 소리. 실제 박수처럼 짧은 노이즈 버스트 몇 개를 수 ms 간격으로 겹치고(손바닥이 여러 지점에서 부딪힘),
 * 대역 통과 필터로 1~2kHz 대역의 "짝" 소리를 만든 뒤 짧은 잔향 꼬리를 붙인다. 기타 오버드라이브 체인은 거치지 않는다.
 */
let noise: AudioBuffer | null = null;

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (noise = b);
}

export function playClap(ctx: AudioContext): void {
  const t0 = ctx.currentTime + 0.005;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  filter.Q.value = 0.9;
  // 대역 통과 필터를 거친 노이즈는 에너지가 원래의 약 1/4 이하로 줄어 크게 키운다.
  // 키운 만큼 피크가 튀어 찢어지지 않도록 리미터(강한 컴프레서)로 받친다
  const out = ctx.createGain();
  out.gain.value = 6;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.05;
  filter.connect(out).connect(limiter).connect(ctx.destination);

  // 부딪힘 버스트 3개 + 잔향 꼬리 1개
  const hits: [delayS: number, peak: number, decayS: number][] = [
    [0, 1, 0.015], [0.011, 0.85, 0.015], [0.022, 0.95, 0.018], [0.03, 0.4, 0.2],
  ];
  for (const [delay, peak, decay] of hits) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const env = ctx.createGain();
    const t = t0 + delay;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + 0.001);
    env.gain.exponentialRampToValueAtTime(0.001, t + decay * 4);
    src.connect(env).connect(filter);
    src.start(t, Math.random() * 0.3);
    src.stop(t + decay * 4 + 0.02);
  }
}
