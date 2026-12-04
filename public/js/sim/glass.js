// Mô phỏng "Bưng kính": hai thợ cùng bưng một tấm kính, chạy tự động qua hàng rào, thùng và hố.
// Phải nhảy CÙNG LÚC: nhảy lệch làm kính nghiêng, nứt; ngã xuống hố thì thử lại từ điểm kiểm tra.
// Hàm thuần: không đụng DOM.

import { mulberry32, clamp, round1 } from './rng.js';

export const GLASS = {
  G: 2000,
  JUMP_V: 820, // độ cao nhảy khoảng 168px
  RUN: 250,
  SEP: 20, // khoảng cách giữa hai thợ
  TILT: 36, // lệch độ cao lớn hơn mức này thì kính nghiêng
  CRACK_T: 0.2, // nghiêng đủ lâu thì nứt
  HEALTH: 3,
  STALL: 0.6,
  PIT_DEATH: -70,
  RESPAWN: 1.3,
  CP_EVERY: 1400,
};

const GAP = { 1: [330, 430], 2: [250, 350], 3: [210, 300] };

export function buildGlassLayout({ seed, length, difficulty = 1 }) {
  const rnd = mulberry32(seed);
  const [gMin, gMax] = GAP[difficulty] ?? GAP[1];
  const obstacles = [];
  let x = 460;
  while (x < length - 420) {
    const r = rnd();
    const kind = r < 0.45 ? 'crate' : r < 0.75 ? 'wall' : 'pit';
    const w = kind === 'crate' ? 56 : kind === 'wall' ? 54 : 110;
    const h = kind === 'crate' ? 44 : kind === 'wall' ? 70 : 0;
    obstacles.push({ kind, x: round1(x), w, h });
    x += w + gMin + rnd() * (gMax - gMin);
  }
  const checkpoints = [];
  for (let cx = GLASS.CP_EVERY; cx < length - 200; cx += GLASS.CP_EVERY) {
    checkpoints.push({ x: cx });
  }
  return { seed, length, difficulty, obstacles, checkpoints };
}

function carrier() {
  return { y: 0, vy: 0, air: false };
}

export function createGlassState(layout) {
  return {
    layout,
    t: 0,
    x: 60,
    L: carrier(),
    R: carrier(),
    health: GLASS.HEALTH,
    crackT: 0,
    stall: 0,
    cracks: 0,
    deaths: 0,
    restarts: 0,
    cpX: 60,
    cpIdx: 0,
    respawn: 0,
    blocked: { L: false, R: false },
    finished: false,
    finishT: null,
  };
}

function resetCarriers(st) {
  st.L = carrier();
  st.R = carrier();
}

function die(st, ev, why) {
  if (st.respawn > 0) return;
  st.respawn = GLASS.RESPAWN;
  st.deaths++;
  ev.push(why);
}

// jumps: danh sách 'L' | 'R' cho các lần nhấn nhảy trong bước này.
export function stepGlass(st, dt, jumps = []) {
  const ev = [];
  if (st.finished) return ev;
  st.t += dt;

  if (st.respawn > 0) {
    st.respawn -= dt;
    if (st.respawn <= 0) {
      st.respawn = 0;
      st.x = st.cpX;
      st.health = GLASS.HEALTH;
      st.crackT = 0;
      st.stall = 0;
      resetCarriers(st);
      st.restarts++;
      ev.push('restart');
    }
    return ev;
  }

  for (const side of jumps) {
    const c = st[side];
    if (c.y <= 0 && c.vy === 0) {
      c.vy = GLASS.JUMP_V;
      ev.push('jump' + side);
    }
  }

  const pits = st.layout.obstacles.filter((o) => o.kind === 'pit');
  for (const side of ['L', 'R']) {
    const c = st[side];
    const xc = st.x + (side === 'L' ? -GLASS.SEP : GLASS.SEP);
    c.vy -= GLASS.G * dt;
    c.y += c.vy * dt;
    const inPit = pits.some((p) => xc >= p.x && xc <= p.x + p.w);
    if (c.y > 0) {
      c.air = true;
    } else if (!inPit) {
      c.y = 0;
      if (c.vy < 0) c.vy = 0;
      if (c.air) {
        c.air = false;
        ev.push('land' + side);
      }
    } else if (c.y < GLASS.PIT_DEATH) {
      die(st, ev, 'fall');
      return ev;
    }
  }

  // Ngoài hố, mọi người đứng trên mặt đất; trong hố thì rơi.
  const dy = st.L.y - st.R.y;
  if (Math.abs(dy) > GLASS.TILT) {
    st.crackT += dt;
    if (st.crackT >= GLASS.CRACK_T) {
      st.crackT = 0;
      st.health--;
      st.cracks++;
      st.stall = Math.max(st.stall, 0.25);
      ev.push('crack');
    }
  } else {
    st.crackT = Math.max(0, st.crackT - dt * 2);
  }
  if (st.health <= 0) {
    die(st, ev, 'shatter');
    return ev;
  }

  if (st.stall > 0) {
    st.stall = Math.max(0, st.stall - dt);
  } else {
    st.x += GLASS.RUN * dt;
  }

  // Va chạm với hàng rào và thùng: thân người đụng vào thì cả đội khựng lại.
  st.blocked = { L: false, R: false };
  for (const o of st.layout.obstacles) {
    if (o.kind === 'pit') continue;
    for (const side of ['L', 'R']) {
      const c = st[side];
      const xc = st.x + (side === 'L' ? -GLASS.SEP : GLASS.SEP);
      if (xc + 8 > o.x && xc - 8 < o.x + o.w && c.y < o.h) {
        st.blocked[side] = true;
        if (st.stall <= 0) {
          st.stall = GLASS.STALL;
          ev.push('bump');
        }
      }
    }
  }

  for (const cp of st.layout.checkpoints) {
    if (st.x >= cp.x && cp.x > st.cpX) {
      st.cpX = cp.x;
      st.cpIdx++;
      ev.push('checkpoint');
    }
  }

  if (st.x >= st.layout.length) {
    st.x = st.layout.length;
    st.finished = true;
    st.finishT = st.t;
    ev.push('finish');
  }
  return ev;
}

// Điểm: mỗi lần nứt hoặc ngã bị trừ điểm. Ít lỗi thì nhiều sao.
export function glassStars(st) {
  const score = st.cracks + st.deaths * 2;
  if (score === 0) return 3;
  if (score <= 2) return 2;
  return 1;
}
