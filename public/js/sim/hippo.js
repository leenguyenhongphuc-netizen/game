// Mô phỏng "Chuyến phao hà mã": hai hà mã ngồi trên một chiếc phao, mỗi người xì hơi một bên.
// Xì đều nhịp thì phao đi thẳng và nhanh; xì lệch thì phao xoay. Xì cùng lúc được thưởng tăng tốc.
// Hàm thuần: không đụng DOM, nên host và test đều dùng được.

import { mulberry32, clamp, round1 } from './rng.js';

export const HIPPO = {
  BANK: 6.2, // nửa chiều rộng dòng sông
  V_START: 7,
  V_BASE: 6, // tốc độ trôi tự nhiên
  V_MAX: 24,
  THRUST: 1.25, // mỗi lần xì một bên
  CO_WINDOW: 0.22, // hai bên xì trong khoảng này thì tính là "cùng xì"
  CO_BONUS: 2.8,
  PUFF_COOLDOWN: 0.12,
  YAW_GAIN: 1.2, // lực xoay = YAW_GAIN * (tỉ lệ xì bên phải - tỉ lệ xì bên trái)
  RATE_T: 0.7, // thời gian "nhớ" các lần xì gần đây
  YAW_DAMP: 1.1,
  RESTORE: 2.2, // phao tự muốn quay về hướng đi
  CURRENT: 0.25, // dòng nước nhẹ kéo phao về giữa sông
  DRAG: 0.5,
  STUN: 0.6,
  INV: 0.9,
  ROCK_DS: 1.6,
  ROCK_DE: 2.0,
  WHIRL_R: 3.0,
};

// Đường sông uốn lượn: lệch ngang của tâm dòng theo quãng đường s.
export function curve(s) {
  return Math.sin(s * 0.006) * 8 + Math.sin(s * 0.017 + 1) * 3;
}

// Độ cong của đường sông (đạo hàm bậc hai của curve): làm hướng đi của dòng nước đổi dần.
export function curveCurv(s) {
  return -0.000288 * Math.sin(s * 0.006) - 0.000867 * Math.sin(s * 0.017 + 1);
}

const DENSITY = { 1: 64, 2: 48, 3: 37 };

export function buildHippoLayout({ seed, length, difficulty = 1 }) {
  const rnd = mulberry32(seed);
  const spacing = DENSITY[difficulty] ?? 48;
  const obstacles = [];
  let s = 170;
  while (s < length - 90) {
    const r = rnd();
    let kind = r < 0.58 ? 'rock' : r < 0.8 ? 'slime' : 'whirl';
    if (kind === 'whirl' && s < 330) kind = 'slime';
    obstacles.push({ kind, s: round1(s), e: round1((rnd() * 2 - 1) * 4.2) });
    s += spacing * (0.75 + rnd() * 0.6);
  }
  const decor = [];
  for (let d = 8; d < length + 80; d += 13 + rnd() * 15) {
    const side = rnd() < 0.5 ? -1 : 1;
    decor.push({
      s: round1(d),
      lat: round1(side * (HIPPO.BANK + 2.5 + rnd() * 12)),
      kind: rnd() < 0.68 ? 'palm' : 'rock',
      size: round1(0.8 + rnd() * 0.6),
      seed: Math.floor(rnd() * 1e6),
    });
  }
  return { seed, length, difficulty, obstacles, decor };
}

export function createHippoState(layout) {
  return {
    layout,
    t: 0,
    s: 0,
    e: 0,
    phi: 0,
    omega: 0,
    v: HIPPO.V_START,
    stun: 0,
    inv: 0,
    hits: 0,
    banks: 0,
    coCount: 0,
    lastPuff: { L: -10, R: -10 },
    rate: { L: 0, R: 0 },
    coAt: -10,
    used: new Set(),
    inWhirl: new Set(),
    finished: false,
    finishT: null,
  };
}

// Tiến một bước. puffs: danh sách 'L' | 'R' cho các lần xì trong bước này.
// Trả về danh sách sự kiện: puffL, puffR, co, rock, slime, whirl, bank, finish.
export function stepHippo(st, dt, puffs = []) {
  const ev = [];
  if (st.finished) return ev;
  st.t += dt;

  for (const side of puffs) {
    if (st.t - st.lastPuff[side] < HIPPO.PUFF_COOLDOWN) continue;
    const other = side === 'L' ? 'R' : 'L';
    const k = st.stun > 0 ? 0.35 : 1;
    st.lastPuff[side] = st.t;
    st.v = Math.min(HIPPO.V_MAX, st.v + HIPPO.THRUST * k);
    st.rate[side] += 1;
    ev.push('puff' + side);
    if (Math.abs(st.lastPuff[other] - st.t) < HIPPO.CO_WINDOW && st.t - st.coAt > 0.5) {
      st.coAt = st.t;
      st.coCount++;
      st.v = Math.min(HIPPO.V_MAX, st.v + HIPPO.CO_BONUS);
      ev.push('co');
    }
  }

  // Tỉ lệ xì của hai bên tự phai dần; lệch nhau mới làm phao xoay.
  const decay = Math.exp(-dt / HIPPO.RATE_T);
  st.rate.L *= decay;
  st.rate.R *= decay;
  const torque = HIPPO.YAW_GAIN * (st.rate.R - st.rate.L);

  const sn = Math.sin(st.phi);
  const cs = Math.cos(st.phi);
  const ds = st.v * cs;
  const dphi = st.omega - curveCurv(st.s) * st.v * cs;
  const domega = torque - HIPPO.YAW_DAMP * st.omega - HIPPO.RESTORE * sn;
  const dv = -HIPPO.DRAG * (st.v - HIPPO.V_BASE) - (st.stun > 0 ? 3 : 0);

  st.s = Math.max(0, st.s + ds * dt);
  st.e += (st.v * sn - HIPPO.CURRENT * st.e) * dt;
  st.phi = clamp(st.phi + dphi * dt, -1.2, 1.2);
  st.omega = clamp(st.omega + domega * dt, -4, 4);
  st.v = clamp(st.v + dv * dt, 0, HIPPO.V_MAX);

  if (Math.abs(st.e) > HIPPO.BANK) {
    const sg = Math.sign(st.e);
    st.e = sg * HIPPO.BANK;
    st.phi = -sg * 0.35;
    st.omega = 0;
    st.v *= 0.6;
    st.banks++;
    ev.push('bank');
  }

  for (const o of st.layout.obstacles) {
    const ds2 = st.s - o.s;
    if (Math.abs(ds2) > 3.6) continue;
    const de = st.e - o.e;
    if (o.kind === 'rock') {
      if (st.inv <= 0 && Math.abs(ds2) < HIPPO.ROCK_DS && Math.abs(de) < HIPPO.ROCK_DE) {
        const sg = de >= 0 ? 1 : -1;
        st.inv = HIPPO.INV;
        st.stun = HIPPO.STUN;
        st.hits++;
        st.v *= 0.3;
        st.phi = sg * 0.6;
        st.omega = sg * 1.2;
        st.s = Math.max(0, st.s - 1.2);
        ev.push('rock');
      }
    } else if (o.kind === 'slime') {
      if (!st.used.has(o) && Math.abs(ds2) < 2 && Math.abs(de) < 2.4) {
        st.used.add(o);
        st.v = Math.min(HIPPO.V_MAX, st.v + 5);
        ev.push('slime');
      }
    } else if (o.kind === 'whirl') {
      const dist = Math.hypot(ds2, de);
      if (dist < HIPPO.WHIRL_R) {
        st.omega += -Math.sign(de || 1) * 1.8 * dt;
        st.v *= 1 - 0.8 * dt;
        if (!st.inWhirl.has(o)) {
          st.inWhirl.add(o);
          ev.push('whirl');
        }
      } else {
        st.inWhirl.delete(o);
      }
    }
  }

  st.inv = Math.max(0, st.inv - dt);
  st.stun = Math.max(0, st.stun - dt);

  if (st.s >= st.layout.length) {
    st.finished = true;
    st.finishT = st.t;
    ev.push('finish');
  }
  return ev;
}

// Số sao: càng ít va chạm càng nhiều sao.
export function hippoStars(st) {
  if (st.hits <= 1) return 3;
  if (st.hits <= 4) return 2;
  return 1;
}
