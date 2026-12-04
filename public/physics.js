// Vật lý đơn giản của phao đua. Chạy giống nhau trên mọi máy vì chỉ phụ thuộc đầu vào và thời gian.

import { LANE } from './track.js';

export const PHYS = {
  START_SPEED: 12,
  BASE_SPEED: 18,
  MAX_SPEED: 24,
  BOOST_SPEED: 34,
  ACCEL: 9,
  STEER: 9,
  STUN_TIME: 0.9,
  STUN_SPEED: 7,
  KNOCK: 9,
  INVULN: 1.2,
  BOOST_TIME: 1.6,
  ROCK_HALF: 1.5,
  HAMMER_HALF: 1.6,
  SLIME_HALF: 2,
  SWEEP: 1.0, // đệm để không bỏ lọt chướng ngại vật khi phao nhảy nhiều trong một khung hình
};

export function createPlayer() {
  return {
    d: 0,
    u: 0,
    v: PHYS.START_SPEED,
    stun: 0,
    boost: 0,
    invuln: 0,
    checkpoint: 0,
    finished: false,
    slimeUsed: new Set(),
  };
}

export function hammerU(o, t) {
  return o.amp * Math.sin(t * o.w + o.ph);
}

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

function approach(value, target, maxDelta) {
  if (value < target) return Math.min(target, value + maxDelta);
  return Math.max(target, value - maxDelta);
}

// Cập nhật một phao trong một khung hình. Trả về danh sách sự kiện để hiển thị (va chạm, boost, checkpoint, về đích).
export function stepPlayer(p, input, dt, layout, t) {
  const events = [];
  if (p.finished) return events;

  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  p.u = clamp(p.u + steer * PHYS.STEER * dt, -LANE, LANE);

  let target = PHYS.MAX_SPEED;
  if (p.stun > 0) target = PHYS.STUN_SPEED;
  else if (p.boost > 0) target = PHYS.BOOST_SPEED;
  p.v = approach(p.v, target, PHYS.ACCEL * dt);

  p.stun = Math.max(0, p.stun - dt);
  p.boost = Math.max(0, p.boost - dt);
  p.invuln = Math.max(0, p.invuln - dt);

  const prevD = p.d;
  p.d += p.v * dt;

  const lo = prevD - PHYS.SWEEP;
  const hi = p.d + PHYS.SWEEP;
  for (const o of layout.obstacles) {
    if (o.d < lo || o.d > hi) continue;
    if (o.type === 'slime') {
      if (!p.slimeUsed.has(o) && Math.abs(p.u - o.u) < PHYS.SLIME_HALF) {
        p.slimeUsed.add(o);
        p.boost = PHYS.BOOST_TIME;
        events.push({ type: 'boost' });
      }
      continue;
    }
    if (p.invuln > 0) continue;
    const hit =
      o.type === 'rock'
        ? Math.abs(p.u - o.u) < PHYS.ROCK_HALF
        : Math.abs(p.u - hammerU(o, t)) < PHYS.HAMMER_HALF;
    if (hit) {
      p.d = Math.max(0, p.d - PHYS.KNOCK);
      p.stun = PHYS.STUN_TIME;
      p.v = PHYS.STUN_SPEED;
      p.invuln = PHYS.INVULN;
      events.push({ type: 'hit', kind: o.type });
      break;
    }
  }

  const cps = layout.checkpoints;
  while (p.checkpoint < cps.length && p.d >= cps[p.checkpoint].d) {
    events.push({ type: 'checkpoint', index: cps[p.checkpoint].index });
    p.checkpoint += 1;
  }

  if (p.d >= layout.length) {
    p.d = layout.length;
    p.finished = true;
    events.push({ type: 'finish' });
  }
  return events;
}
