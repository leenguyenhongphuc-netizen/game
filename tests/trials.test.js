import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const trials = JSON.parse(readFileSync(new URL('../public/tay-du-ky/data/trials.json', import.meta.url), 'utf8')).trials;
const chars = JSON.parse(readFileSync(new URL('../public/tay-du-ky/data/characters.json', import.meta.url), 'utf8'));
const MECHANICS = new Set(['boss', 'puzzle', 'escort', 'trick', 'river', 'fight']);

test('có đúng 81 kiếp nạn, thứ tự 1..81 liên tục', () => {
  assert.equal(trials.length, 81);
  trials.forEach((t, i) => assert.equal(t.order, i + 1));
});

test('id không trùng và mỗi kiếp có trạng thái hợp lệ', () => {
  assert.equal(new Set(trials.map((t) => t.id)).size, 81);
  for (const t of trials) assert.ok(['verified', 'todo'].includes(t.status), t.id);
});

test('số người chơi hợp lệ trong khoảng 1-5', () => {
  for (const t of trials) {
    assert.ok(t.min_players >= 1 && t.max_players <= 5 && t.min_players <= t.max_players, t.id);
  }
});

test('cơ chế thuộc danh sách cho phép', () => {
  for (const t of trials) assert.ok(MECHANICS.has(t.mechanic), t.id);
});

test('có đúng 5 nhân vật, đủ các trường', () => {
  assert.deepEqual(Object.keys(chars).sort(), ['bailongma', 'bajie', 'shaseng', 'tangseng', 'wukong']);
  for (const c of Object.values(chars)) assert.ok(c.name && c.role && c.skill, c.name);
});

test('kiếp đã xác minh có tên, nội dung và phối hợp', () => {
  for (const t of trials.filter((x) => x.status === 'verified')) {
    assert.ok(t.name && t.story && t.co_op, t.id);
  }
});
