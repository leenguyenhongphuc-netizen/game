import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager, RoomError, MAX_SPEED } from '../server/rooms.js';
import { CHAPTERS, MAX_PLAYERS } from '../shared/chapters.js';

// Đồng hồ và bộ lập lịch giả để test theo thời gian được kiểm soát.
function makeClock() {
  let t = 1_000_000;
  const timers = [];
  return {
    now: () => t,
    advance(ms) {
      t += ms;
      for (const timer of timers.splice(0)) {
        if (timer.at <= t) timer.fn();
        else timers.push(timer);
      }
    },
    schedule(fn, ms) {
      timers.push({ at: t + ms, fn });
    },
  };
}

function setup() {
  const clock = makeClock();
  let changes = 0;
  const m = new RoomManager({
    now: clock.now,
    schedule: clock.schedule,
    countdownMs: 3000,
    onChange: () => changes++,
    random: Math.random,
  });
  return { m, clock, changes: () => changes };
}

function readyAll(m, ids) {
  for (const id of ids) m.ready(id);
}

// Đưa một người chạy tới đích theo từng bước 1 giây, đúng với giới hạn tốc độ của server.
function runToFinish(m, clock, id, length) {
  const room = m.roomOf(id);
  for (let guard = 0; guard < 1000 && !room.players.get(id).finished; guard++) {
    clock.advance(1000);
    const cur = room.players.get(id).d;
    m.updateState(id, Math.min(length, cur + 40), 0);
  }
}

describe('tạo và vào phòng', () => {
  test('tạo phòng trả về mã 4 ký tự và đặt người tạo làm chủ phòng', () => {
    const { m } = setup();
    const room = m.create('a', 'An');
    assert.equal(room.code.length, 4);
    assert.equal(room.host, 'a');
    assert.equal(room.players.size, 1);
  });

  test('vào phòng bằng mã (không phân biệt hoa thường, có khoảng trắng)', () => {
    const { m } = setup();
    const room = m.create('a', 'An');
    m.join(` ${room.code.toLowerCase()} `, 'b', 'Bình');
    assert.equal(room.players.size, 2);
  });

  test('mã sai báo lỗi tiếng Việt', () => {
    const { m } = setup();
    assert.throws(() => m.join('ZZZZ', 'b', 'Bình'), (e) => e instanceof RoomError && /Không tìm thấy/.test(e.message));
  });

  test('không thể vào khi đã ở phòng khác', () => {
    const { m } = setup();
    const room = m.create('a', 'An');
    m.create('b', 'Bình');
    assert.throws(() => m.join(room.code, 'b', 'Bình'), RoomError);
  });

  test('phòng đầy không nhận thêm người', () => {
    const { m } = setup();
    const room = m.create('p0', 'P0');
    for (let i = 1; i < MAX_PLAYERS; i++) m.join(room.code, `p${i}`, `P${i}`);
    assert.throws(() => m.join(room.code, 'extra', 'Extra'), /đầy/);
  });

  test('tên trống hoặc có ký tự HTML được làm sạch', () => {
    const { m } = setup();
    const room = m.create('a', '   ');
    assert.equal(room.players.get('a').name, 'Khách');
    m.join(room.code, 'b', '<b>xin chào</b>');
    assert.equal(room.players.get('b').name, 'bxin chào/b');
  });

  test('mỗi người có màu riêng', () => {
    const { m } = setup();
    const room = m.create('a', 'A');
    m.join(room.code, 'b', 'B');
    const colors = [...room.players.values()].map((p) => p.color);
    assert.notEqual(colors[0], colors[1]);
  });
});

describe('vòng đời ván đua', () => {
  test('chỉ chủ phòng mới bắt đầu được', () => {
    const { m } = setup();
    const room = m.create('a', 'A');
    m.join(room.code, 'b', 'B');
    assert.throws(() => m.start('b'), /Chỉ chủ phòng/);
    m.start('a');
    assert.equal(room.phase, 'story');
  });

  test('story -> countdown khi mọi người đã sẵn sàng, rồi sang race sau 3 giây', () => {
    const { m, clock } = setup();
    const room = m.create('a', 'A');
    m.join(room.code, 'b', 'B');
    m.start('a');
    m.ready('a');
    assert.equal(room.phase, 'story');
    m.ready('b');
    assert.equal(room.phase, 'countdown');
    clock.advance(2999);
    assert.equal(room.phase, 'countdown');
    clock.advance(1);
    assert.equal(room.phase, 'race');
  });

  test('cập nhật vị trí chỉ có tác dụng khi đang race', () => {
    const { m } = setup();
    const room = m.create('a', 'A');
    m.start('a');
    m.ready('a');
    m.updateState('a', 500, 0);
    assert.equal(room.players.get('a').d, 0);
  });

  test('tốc độ bất thường bị kẹp lại (chống gian lận đơn giản)', () => {
    const { m, clock } = setup();
    const room = m.create('a', 'A');
    m.start('a');
    m.ready('a');
    clock.advance(3000);
    clock.advance(1000); // 1 giây đua
    m.updateState('a', 100000, 0);
    assert.ok(room.players.get('a').d <= MAX_SPEED * 1 + 2 + 0.001);
  });

  test('về đích: người đầu tiên có place 1, cả nhóm về đích thì kết thúc race', () => {
    const { m, clock } = setup();
    const room = m.create('a', 'A');
    m.join(room.code, 'b', 'B');
    m.start('a');
    readyAll(m, ['a', 'b']);
    clock.advance(3000);
    const length = CHAPTERS[0].length;
    runToFinish(m, clock, 'b', length);
    assert.equal(room.players.get('b').place, 1);
    assert.equal(room.phase, 'race');
    runToFinish(m, clock, 'a', length);
    assert.equal(room.players.get('a').place, 2);
    assert.equal(room.phase, 'results');
  });

  test('hết giờ thì ván kết thúc, người chưa về đích là DNF (place null)', () => {
    const { m, clock } = setup();
    const room = m.create('a', 'A');
    m.join(room.code, 'b', 'B');
    m.start('a');
    readyAll(m, ['a', 'b']);
    clock.advance(3000);
    runToFinish(m, clock, 'a', CHAPTERS[0].length);
    clock.advance(10 * 60 * 1000);
    assert.equal(room.phase, 'results');
    assert.equal(room.players.get('b').place, null);
  });

  test('chủ phòng đi tiếp chương sau, hết chương thì sang ending', () => {
    const { m, clock } = setup();
    const room = m.create('a', 'A');
    m.start('a');
    for (let c = 0; c < CHAPTERS.length; c++) {
      if (c > 0) assert.equal(room.phase, 'story');
      m.ready('a');
      clock.advance(3000);
      runToFinish(m, clock, 'a', CHAPTERS[c].length);
      assert.equal(room.phase, 'results', `chương ${c + 1}`);
      m.next('a');
    }
    assert.equal(room.phase, 'ending');
  });

  test('người rời phòng lúc đang story không làm kẹt ván (còn lại đều sẵn sàng thì bắt đầu)', () => {
    const { m, clock } = setup();
    const room = m.create('a', 'A');
    m.join(room.code, 'b', 'B');
    m.start('a');
    m.ready('a');
    m.leave('b');
    assert.equal(room.phase, 'countdown');
    clock.advance(3000);
    assert.equal(room.phase, 'race');
  });

  test('chủ phòng rời đi thì chuyển quyền cho người khác', () => {
    const { m } = setup();
    const room = m.create('a', 'A');
    m.join(room.code, 'b', 'B');
    m.leave('a');
    assert.equal(room.host, 'b');
  });

  test('phòng trống bị xoá', () => {
    const { m } = setup();
    const room = m.create('a', 'A');
    m.leave('a');
    assert.equal(m.rooms.has(room.code), false);
  });

  test('về sảnh sau ván: trạng thái được reset', () => {
    const { m, clock } = setup();
    const room = m.create('a', 'A');
    m.start('a');
    m.ready('a');
    clock.advance(3000);
    runToFinish(m, clock, 'a', CHAPTERS[0].length);
    m.backToLobby('a');
    assert.equal(room.phase, 'lobby');
    assert.equal(room.chapter, 0);
    assert.equal(room.players.get('a').finished, false);
  });
});

describe('snapshot', () => {
  test('trả về đủ thông tin cho client', () => {
    const { m } = setup();
    const room = m.create('a', 'A');
    const snap = m.snapshot(room, 42);
    assert.equal(snap.code, room.code);
    assert.equal(snap.serverNow, 42);
    assert.equal(snap.length, CHAPTERS[0].length);
    assert.equal(snap.players[0].name, 'A');
  });
});
