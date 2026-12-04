import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildHippoLayout, createHippoState, stepHippo, HIPPO, hippoStars } from '../public/js/sim/hippo.js';

const DT = 1 / 60;

// Chạy một ván với lịch xì cho trước: schedule(t) trả về mảng 'L'|'R' xì trong frame đó.
function run(layout, schedule, maxT = 300) {
  const st = createHippoState(layout);
  let events = [];
  const all = [];
  for (let i = 0; i < maxT / DT && !st.finished; i++) {
    const puffs = schedule(st.t, st) || [];
    events = stepHippo(st, DT, puffs);
    all.push(...events);
  }
  return { st, events: all };
}

const flat = (length) => ({ seed: 1, length, difficulty: 1, obstacles: [], decor: [] });

describe('chuyến phao hà mã', () => {
  test('xì đều hai bên luân phiên đi thẳng và về đích', () => {
    const { st } = run(flat(900), (t) => {
      // L mỗi 0.5s, R cách 0.25s: nhịp đều, xen kẽ
      const frame = Math.round(t / DT);
      const out = [];
      if (frame % 30 === 0) out.push('L');
      if (frame % 30 === 15) out.push('R');
      return out;
    });
    assert.equal(st.finished, true, 'phải về đích');
    assert.ok(Math.abs(st.e) < 1.5, `phao phải đi gần tâm dòng, e=${st.e.toFixed(2)}`);
    assert.equal(st.banks, 0);
  });

  test('chỉ một người xì thì phao lệch khỏi đường thẳng', () => {
    const { st } = run(flat(900), (t) => {
      const frame = Math.round(t / DT);
      return frame % 20 === 0 ? ['L'] : [];
    }, 60);
    const straight = run(flat(900), (t) => {
      const frame = Math.round(t / DT);
      if (frame % 30 === 0) return ['L'];
      if (frame % 30 === 15) return ['R'];
      return [];
    }, 60).st;
    assert.ok(Math.abs(st.e) > Math.abs(straight.e) + 1, `xì một bên phải lệch hơn (${st.e.toFixed(2)} vs ${straight.e.toFixed(2)})`);
  });

  test('xì cùng lúc hai bên kích hoạt thưởng "cùng xì"', () => {
    const { events } = run(flat(900), (t) => {
      const frame = Math.round(t / DT);
      return frame === 60 ? ['L', 'R'] : [];
    }, 3);
    assert.ok(events.includes('co'));
  });

  test('va đá làm mất tốc độ và tính là một lần va chạm', () => {
    const layout = { seed: 1, length: 400, difficulty: 1, decor: [], obstacles: [{ kind: 'rock', s: 40, e: 0 }] };
    const st = createHippoState(layout);
    st.s = 39; st.v = 20; st.e = 0; st.phi = 0;
    const ev = stepHippo(st, DT, []);
    assert.ok(ev.includes('rock'));
    assert.equal(st.hits, 1);
    assert.ok(st.v < 10);
    // Trong thời gian bất khả xâm phạm không tính thêm
    stepHippo(st, DT, []);
    assert.equal(st.hits, 1);
  });

  test('bánh xe nước (whirl) kéo phao về tâm và sinh sự kiện một lần', () => {
    const layout = { seed: 1, length: 400, difficulty: 1, decor: [], obstacles: [{ kind: 'whirl', s: 60, e: 0 }] };
    const st = createHippoState(layout);
    st.s = 58; st.e = 1.5; st.v = 8;
    const evs = [];
    for (let i = 0; i < 90; i++) evs.push(...stepHippo(st, DT, []));
    assert.equal(evs.filter((e) => e === 'whirl').length, 1);
  });

  test('số sao giảm theo số lần va chạm', () => {
    const st = createHippoState(flat(100));
    st.hits = 0; assert.equal(hippoStars(st), 3);
    st.hits = 3; assert.equal(hippoStars(st), 2);
    st.hits = 9; assert.equal(hippoStars(st), 1);
  });

  test('layout cùng seed thì giống nhau; độ khó cao hơn có nhiều chướng ngại hơn', () => {
    const a = buildHippoLayout({ seed: 42, length: 900, difficulty: 1 });
    const b = buildHippoLayout({ seed: 42, length: 900, difficulty: 1 });
    assert.deepEqual(a.obstacles, b.obstacles);
    const hard = buildHippoLayout({ seed: 42, length: 900, difficulty: 3 });
    assert.ok(hard.obstacles.length > a.obstacles.length);
  });

  test('tốc độ không vượt quá giới hạn', () => {
    const st = createHippoState(flat(5000));
    for (let i = 0; i < 1200; i++) stepHippo(st, DT, ['L', 'R']);
    assert.ok(st.v <= HIPPO.V_MAX + 1e-9);
  });
});
