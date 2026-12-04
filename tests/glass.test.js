import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildGlassLayout, createGlassState, stepGlass, glassStars, GLASS } from '../public/js/sim/glass.js';

const DT = 1 / 60;
// Khoảng cách (px) trước chướng ngại thì nhảy để cả hai thợ vượt qua đúng lúc.
const LEAD = { crate: 55, wall: 58, pit: 42 };

// Thợ "giỏi": nhảy cùng lúc, đúng khoảng cách trước mỗi chướng ngại.
// lead = khoảng cách (px) trước mép trái chướng ngại thì nhảy.
function skilledPlayer(st, layout, lead = { crate: 80, wall: 80, pit: 60 }) {
  const jumps = [];
  const next = layout.obstacles.find((o) => o.x + o.w > st.x - 20 && o.kind !== undefined && !o._done);
  if (next && !st.blocked.L) {
    const d = next.x - st.x;
    const want = lead[next.kind];
    if (d <= want && d > want - 6 && st.L.y <= 0 && st.L.vy === 0) {
      jumps.push('L', 'R');
    }
  }
  return jumps;
}

function play(layout, policy, maxT = 240) {
  const st = createGlassState(layout);
  const all = [];
  for (let i = 0; i < maxT / DT && !st.finished; i++) {
    const jumps = policy(st);
    all.push(...stepGlass(st, DT, jumps));
  }
  return { st, events: all };
}

const layout = (seed = 5, difficulty = 1) => buildGlassLayout({ seed, length: 3200, difficulty });

describe('bưng kính', () => {
  test('hai thợ nhảy cùng lúc thì không nứt và về đích', () => {
    const L = layout(5);
    const { st } = play(L, (s) => {
      // Đợi đến đúng vị trí trước mỗi chướng ngại rồi nhảy cả hai
      if (s.respawn > 0) return [];
      const ob = L.obstacles.find((o) => o.x + o.w > s.x && o.x - s.x < 130 && o.x - s.x > 40);
      if (ob && s.L.y <= 0 && s.L.vy === 0 && !s.jumpedFor?.[ob.x] && ob.x - s.x <= LEAD[ob.kind] + 2) {
        s.jumpedFor = { ...(s.jumpedFor || {}), [ob.x]: true };
        return ['L', 'R'];
      }
      return [];
    });
    assert.equal(st.finished, true, `phải về đích (x=${st.x.toFixed(0)}, deaths=${st.deaths}, cracks=${st.cracks})`);
    assert.equal(st.cracks, 0, 'nhảy đồng bộ không được làm kính nứt');
  });

  test('chỉ một người nhảy thì kính nứt', () => {
    const L = layout(5);
    const { st } = play(L, (s) => {
      if (s.respawn > 0 || s.L.y > 0) return [];
      const ob = L.obstacles.find((o) => o.x - s.x < 130 && o.x - s.x > 40);
      if (ob && !s.jumpedFor?.[ob.x] && ob.x - s.x <= LEAD[ob.kind] + 2) {
        s.jumpedFor = { ...(s.jumpedFor || {}), [ob.x]: true };
        return ['L'];
      }
      return [];
    }, 30);
    assert.ok(st.cracks > 0, 'nhảy lệch phải làm kính nứt');
  });

  test('ngã xuống hố thì thử lại từ điểm kiểm tra', () => {
    const L = { seed: 1, length: 1000, difficulty: 1, checkpoints: [], obstacles: [{ kind: 'pit', x: 300, w: 110, h: 0 }] };
    const st = createGlassState(L);
    st.x = 280;
    let died = false;
    for (let i = 0; i < 600 && !died; i++) {
      const ev = stepGlass(st, DT, []);
      died = ev.includes('fall');
    }
    assert.ok(died, 'đứng yên trong hố phải ngã');
    for (let i = 0; i < 200; i++) stepGlass(st, DT, []);
    assert.equal(st.restarts, 1);
    assert.equal(st.health, GLASS.HEALTH);
  });

  test('sao giảm theo số lần nứt và ngã', () => {
    const st = createGlassState(layout(1));
    st.cracks = 0; st.deaths = 0; assert.equal(glassStars(st), 3);
    st.cracks = 1; assert.equal(glassStars(st), 2);
    st.cracks = 3; assert.equal(glassStars(st), 1);
  });

  test('layout cùng seed thì giống nhau và có điểm kiểm tra', () => {
    const a = layout(9);
    const b = layout(9);
    assert.deepEqual(a.obstacles, b.obstacles);
    assert.ok(a.checkpoints.length >= 1);
  });
});
