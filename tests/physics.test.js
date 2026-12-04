import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { buildLayout, LANE, centerX } from '../public/track.js';
import { createPlayer, stepPlayer, hammerU, PHYS } from '../public/physics.js';
import { CHAPTERS } from '../shared/chapters.js';

const NO_INPUT = { left: false, right: false };

describe('đường đua', () => {
  test('mỗi chương có số chướng ngại và checkpoint hợp lý, sắp xếp theo d', () => {
    for (const chapter of CHAPTERS) {
      const layout = buildLayout(chapter);
      assert.ok(layout.obstacles.length > 10, `chương ${chapter.id} có đủ chướng ngại`);
      const ds = layout.obstacles.map((o) => o.d);
      assert.deepEqual(ds, [...ds].sort((a, b) => a - b));
      assert.ok(layout.checkpoints.length >= 1);
      assert.ok(layout.checkpoints.every((c) => c.d < chapter.length));
    }
  });

  test('cùng seed thì cùng layout (mọi máy đều thấy giống nhau)', () => {
    const a = buildLayout(CHAPTERS[1]);
    const b = buildLayout(CHAPTERS[1]);
    assert.deepEqual(a.obstacles, b.obstacles);
  });

  test('chướng ngại không nằm ngoài làn đua', () => {
    for (const chapter of CHAPTERS) {
      for (const o of buildLayout(chapter).obstacles) {
        if (o.type !== 'hammer') assert.ok(Math.abs(o.u) <= LANE, 'u trong làn');
      }
    }
  });

  test('centerX là hàm liên tục', () => {
    for (let d = 0; d < 1000; d += 1) {
      assert.ok(Math.abs(centerX(d + 0.01) - centerX(d)) < 0.1);
    }
  });
});

describe('vật lý phao', () => {
  test('không bấm gì thì phao vẫn tiến về phía trước', () => {
    const layout = { obstacles: [], checkpoints: [], length: 1000 };
    const p = createPlayer();
    for (let i = 0; i < 60; i++) stepPlayer(p, NO_INPUT, 1 / 60, layout, i / 60);
    assert.ok(p.d > 10);
  });

  test('bấm trái/phải thì u đổi và bị kẹp trong làn', () => {
    const layout = { obstacles: [], checkpoints: [], length: 1000 };
    const p = createPlayer();
    for (let i = 0; i < 600; i++) stepPlayer(p, { left: false, right: true }, 1 / 60, layout, 0);
    assert.equal(p.u, LANE);
  });

  test('đá trúng thì phao bị đẩy lùi, bị choáng và có thời gian miễn nhiễm', () => {
    const layout = { obstacles: [{ type: 'rock', d: 100, u: 0 }], checkpoints: [], length: 1000 };
    const p = createPlayer();
    p.d = 99;
    p.v = 20;
    const events = stepPlayer(p, NO_INPUT, 1 / 60, layout, 0);
    assert.ok(events.some((e) => e.type === 'hit' && e.kind === 'rock'));
    assert.ok(p.d < 100 - PHYS.KNOCK + 2);
    assert.ok(p.stun > 0);
    assert.ok(p.invuln > 0);
  });

  test('búa xoay: hit khi u trùng vị trí búa, không hit khi lệch xa', () => {
    const hammer = { type: 'hammer', d: 50, amp: 4, w: 2, ph: 0, u: 0 };
    const t = Math.PI / 4; // sin(t*w) = sin(pi/2) = 1 => búa ở u = 4
    assert.equal(Math.round(hammerU(hammer, t)), 4);
    const layout = { obstacles: [hammer], checkpoints: [], length: 1000 };

    const miss = createPlayer();
    miss.d = 49.5;
    miss.v = 10;
    miss.u = -4;
    assert.deepEqual(stepPlayer(miss, NO_INPUT, 1 / 60, layout, t).filter((e) => e.type === 'hit'), []);

    const hit = createPlayer();
    hit.d = 49.5;
    hit.v = 10;
    hit.u = 4;
    assert.ok(stepPlayer(hit, NO_INPUT, 1 / 60, layout, t).some((e) => e.type === 'hit'));
  });

  test('slime chỉ tăng tốc một lần cho mỗi vũng', () => {
    const slime = { type: 'slime', d: 20, u: 0 };
    const layout = { obstacles: [slime], checkpoints: [], length: 1000 };
    const p = createPlayer();
    p.d = 19.5;
    const first = stepPlayer(p, NO_INPUT, 1 / 60, layout, 0);
    assert.ok(first.some((e) => e.type === 'boost'));
    p.d = 19.5;
    const second = stepPlayer(p, NO_INPUT, 1 / 60, layout, 0);
    assert.ok(!second.some((e) => e.type === 'boost'));
  });

  test('checkpoint được ghi nhận đúng một lần khi đi qua', () => {
    const layout = { obstacles: [], checkpoints: [{ d: 30, index: 1 }], length: 1000 };
    const p = createPlayer();
    p.d = 29.9;
    const e1 = stepPlayer(p, NO_INPUT, 1 / 60, layout, 0);
    assert.equal(e1.filter((e) => e.type === 'checkpoint').length, 1);
    const e2 = stepPlayer(p, NO_INPUT, 1 / 60, layout, 0);
    assert.equal(e2.filter((e) => e.type === 'checkpoint').length, 0);
  });

  test('về đích thì dừng, phát sự kiện finish một lần', () => {
    const layout = { obstacles: [], checkpoints: [], length: 100 };
    const p = createPlayer();
    p.d = 99.9;
    const events = stepPlayer(p, NO_INPUT, 1 / 60, layout, 0);
    assert.ok(events.some((e) => e.type === 'finish'));
    assert.equal(p.d, 100);
    assert.deepEqual(stepPlayer(p, NO_INPUT, 1 / 60, layout, 0), []);
  });
});
