// Âm thanh tổng hợp bằng WebAudio: không cần file âm thanh. Có nút tắt tiếng.

let ctx = null;
let muted = localStorage.getItem('lxbb-mute') === '1';

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(v) {
  muted = v;
  localStorage.setItem('lxbb-mute', v ? '1' : '0');
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', vol = 0.2, slideTo = null, delay = 0 } = {}) {
  const a = ac();
  if (!a || muted) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur, { vol = 0.2, cutoff = 800, delay = 0 } = {}) {
  const a = ac();
  if (!a || muted) return;
  const t0 = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t0);
}

const SFX = {
  puffL: () => noise(0.25, { vol: 0.5, cutoff: 500 }),
  puffR: () => noise(0.25, { vol: 0.5, cutoff: 500 }),
  co: () => {
    tone(660, 0.12, { type: 'triangle', vol: 0.25 });
    tone(990, 0.2, { type: 'triangle', vol: 0.25, delay: 0.09 });
  },
  rock: () => {
    tone(160, 0.25, { vol: 0.4, slideTo: 60 });
    noise(0.15, { vol: 0.3, cutoff: 300 });
  },
  slime: () => tone(520, 0.3, { type: 'sine', vol: 0.3, slideTo: 260 }),
  whirl: () => noise(0.4, { vol: 0.15, cutoff: 1200 }),
  bank: () => tone(200, 0.15, { type: 'square', vol: 0.12, slideTo: 120 }),
  jumpL: () => tone(380, 0.22, { type: 'triangle', vol: 0.25, slideTo: 760 }),
  jumpR: () => tone(380, 0.22, { type: 'triangle', vol: 0.25, slideTo: 760 }),
  landL: () => noise(0.07, { vol: 0.25, cutoff: 900 }),
  landR: () => noise(0.07, { vol: 0.25, cutoff: 900 }),
  bump: () => tone(140, 0.2, { vol: 0.35, slideTo: 80 }),
  crack: () => {
    noise(0.12, { vol: 0.5, cutoff: 6000 });
    tone(1800, 0.25, { type: 'sine', vol: 0.12, slideTo: 900 });
  },
  shatter: () => {
    noise(0.5, { vol: 0.6, cutoff: 7000 });
    tone(2000, 0.4, { type: 'sine', vol: 0.15, slideTo: 500 });
  },
  fall: () => tone(600, 0.6, { type: 'sawtooth', vol: 0.2, slideTo: 90 }),
  checkpoint: () => tone(880, 0.25, { type: 'triangle', vol: 0.25 }),
  restart: () => tone(330, 0.3, { type: 'triangle', vol: 0.2, slideTo: 440 }),
  finish: () => {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.25, delay: i * 0.1 }));
  },
  countdown: () => tone(660, 0.12, { type: 'square', vol: 0.12 }),
  go: () => tone(990, 0.35, { type: 'triangle', vol: 0.3 }),
  click: () => tone(700, 0.05, { type: 'triangle', vol: 0.15 }),
  win: () => {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.25, delay: i * 0.12 }));
  },
};

export function sfx(name) {
  const fn = SFX[name];
  if (fn) fn();
}

// Mở khoá âm thanh sau cử chỉ người dùng (trình duyệt yêu cầu).
export function unlockAudio() {
  ac();
}
