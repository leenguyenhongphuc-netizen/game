// Quản lý phòng chơi: vòng đời lobby -> story -> countdown -> race -> results -> (story | ending).
// Không phụ thuộc vào socket, nên có thể test trực tiếp.

import { CHAPTERS, MAX_PLAYERS, PLAYER_COLORS } from '../shared/chapters.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 4;
// Tốc độ tối đa cho phép (kể cả boost). Vượt quá sẽ bị server kẹp lại (chống gian lận đơn giản).
export const MAX_SPEED = 46;
const LATERAL_LIMIT = 6;
const COUNTDOWN_MS = 3000;
const RACE_TIMEOUT_PER_UNIT_MS = 60; // thời gian tối đa mỗi đơn vị quãng đường
const RACE_TIMEOUT_BASE_MS = 60000;

export function sanitizeName(raw) {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .trim()
    .slice(0, 16);
  return cleaned || 'Khách';
}

export class RoomError extends Error {}

export class RoomManager {
  constructor({
    now = () => Date.now(),
    schedule = (fn, ms) => setTimeout(fn, ms),
    onChange = () => {},
    countdownMs = COUNTDOWN_MS,
    random = Math.random,
  } = {}) {
    this.now = now;
    this.schedule = schedule;
    this.onChange = onChange;
    this.countdownMs = countdownMs;
    this.random = random;
    this.rooms = new Map();
    this.playerRoom = new Map(); // playerId -> code
  }

  // ---- Helpers -------------------------------------------------------------

  genCode() {
    for (let attempt = 0; attempt < 1000; attempt++) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) {
        code += CODE_CHARS[Math.floor(this.random() * CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new RoomError('Không tạo được mã phòng, thử lại sau');
  }

  roomOf(playerId) {
    const code = this.playerRoom.get(playerId);
    return code ? this.rooms.get(code) ?? null : null;
  }

  isAlive(room) {
    return this.rooms.get(room.code) === room;
  }

  addPlayer(room, playerId, name) {
    const used = new Set([...room.players.values()].map((p) => p.color));
    const color = PLAYER_COLORS.findIndex((_, i) => !used.has(i));
    room.players.set(playerId, {
      id: playerId,
      name: sanitizeName(name),
      color: color === -1 ? 0 : color,
      d: 0,
      u: 0,
      finished: false,
      place: null,
      time: null,
      ready: false,
      lastT: null,
    });
    this.playerRoom.set(playerId, room.code);
  }

  changed(room) {
    this.onChange(room);
  }

  // ---- Lệnh từ người chơi ---------------------------------------------------

  create(playerId, name) {
    if (this.roomOf(playerId)) throw new RoomError('Bạn đang ở trong một phòng khác');
    const code = this.genCode();
    const room = {
      code,
      host: playerId,
      phase: 'lobby',
      chapter: 0,
      startAt: 0,
      raceStart: 0,
      finishCount: 0,
      players: new Map(),
    };
    this.rooms.set(code, room);
    this.addPlayer(room, playerId, name);
    this.changed(room);
    return room;
  }

  join(code, playerId, name) {
    if (this.roomOf(playerId)) throw new RoomError('Bạn đang ở trong một phòng khác');
    const room = this.rooms.get(String(code ?? '').trim().toUpperCase());
    if (!room) throw new RoomError('Không tìm thấy phòng với mã này');
    if (room.phase !== 'lobby') throw new RoomError('Phòng đang thi đấu, hãy đợi ván sau');
    if (room.players.size >= MAX_PLAYERS) throw new RoomError('Phòng đã đầy');
    this.addPlayer(room, playerId, name);
    this.changed(room);
    return room;
  }

  leave(playerId) {
    const room = this.roomOf(playerId);
    if (!room) return null;
    room.players.delete(playerId);
    this.playerRoom.delete(playerId);
    if (room.players.size === 0) {
      this.rooms.delete(room.code);
      return null;
    }
    if (room.host === playerId) {
      room.host = room.players.keys().next().value;
    }
    this.checkProgress(room);
    this.changed(room);
    return room;
  }

  start(playerId) {
    const room = this.requireHost(playerId);
    if (room.phase !== 'lobby') throw new RoomError('Phòng đang bận');
    room.chapter = 0;
    this.enterStory(room);
    this.changed(room);
  }

  ready(playerId) {
    const room = this.roomOf(playerId);
    if (!room || room.phase !== 'story') return;
    room.players.get(playerId).ready = true;
    this.checkProgress(room);
    this.changed(room);
  }

  updateState(playerId, d, u) {
    const room = this.roomOf(playerId);
    if (!room || room.phase !== 'race') return;
    const p = room.players.get(playerId);
    if (!p || p.finished) return;

    const t = this.now();
    const since = p.lastT ?? room.raceStart;
    const dt = Math.max(0, (t - since) / 1000);
    p.lastT = t;

    const length = CHAPTERS[room.chapter].length;
    const maxD = p.d + MAX_SPEED * dt + 2;
    const nextD = Math.min(Number(d), maxD);
    p.d = Math.max(0, Number.isFinite(nextD) ? nextD : p.d);
    const nextU = Number(u);
    p.u = Number.isFinite(nextU) ? Math.max(-LATERAL_LIMIT, Math.min(LATERAL_LIMIT, nextU)) : p.u;

    if (p.d >= length) {
      p.d = length;
      p.finished = true;
      room.finishCount += 1;
      p.place = room.finishCount;
      p.time = t - room.raceStart;
    }
    this.checkProgress(room);
    this.changed(room);
  }

  next(playerId) {
    const room = this.requireHost(playerId);
    if (room.phase !== 'results') throw new RoomError('Chưa thể chuyển chương');
    if (room.chapter + 1 < CHAPTERS.length) {
      room.chapter += 1;
      this.enterStory(room);
    } else {
      room.phase = 'ending';
    }
    this.changed(room);
  }

  backToLobby(playerId) {
    const room = this.requireHost(playerId);
    if (room.phase !== 'results' && room.phase !== 'ending') {
      throw new RoomError('Chưa thể về sảnh lúc này');
    }
    room.phase = 'lobby';
    room.chapter = 0;
    room.finishCount = 0;
    for (const p of room.players.values()) this.resetPlayer(p);
    this.changed(room);
  }

  // ---- Chuyển pha nội bộ ----------------------------------------------------

  requireHost(playerId) {
    const room = this.roomOf(playerId);
    if (!room) throw new RoomError('Bạn chưa vào phòng nào');
    if (room.host !== playerId) throw new RoomError('Chỉ chủ phòng mới làm được việc này');
    return room;
  }

  resetPlayer(p) {
    p.d = 0;
    p.u = 0;
    p.finished = false;
    p.place = null;
    p.time = null;
    p.ready = false;
    p.lastT = null;
  }

  enterStory(room) {
    room.phase = 'story';
    for (const p of room.players.values()) this.resetPlayer(p);
    room.finishCount = 0;
  }

  // Gọi sau mỗi thay đổi: tự chuyển pha khi mọi người đã sẵn sàng hoặc đã về đích.
  checkProgress(room) {
    if (room.phase === 'story' && room.players.size > 0 && [...room.players.values()].every((p) => p.ready)) {
      this.startCountdown(room);
    } else if (room.phase === 'race' && room.players.size > 0 && [...room.players.values()].every((p) => p.finished)) {
      this.finishRace(room);
    }
  }

  startCountdown(room) {
    room.phase = 'countdown';
    room.startAt = this.now() + this.countdownMs;
    for (const p of room.players.values()) this.resetPlayer(p);
    this.changed(room);
    this.schedule(() => {
      if (!this.isAlive(room) || room.phase !== 'countdown') return;
      this.beginRace(room);
    }, this.countdownMs);
  }

  beginRace(room) {
    room.phase = 'race';
    room.raceStart = this.now();
    room.finishCount = 0;
    const length = CHAPTERS[room.chapter].length;
    const timeout = RACE_TIMEOUT_BASE_MS + length * RACE_TIMEOUT_PER_UNIT_MS;
    const chapter = room.chapter;
    this.changed(room);
    this.schedule(() => {
      if (!this.isAlive(room) || room.phase !== 'race' || room.chapter !== chapter) return;
      this.finishRace(room);
      this.changed(room);
    }, timeout);
  }

  finishRace(room) {
    room.phase = 'results';
    this.changed(room);
  }

  // ---- Dữ liệu gửi cho client -------------------------------------------------

  snapshot(room, now = this.now()) {
    const chapter = CHAPTERS[room.chapter];
    return {
      code: room.code,
      host: room.host,
      phase: room.phase,
      chapter: room.chapter,
      chapterName: chapter ? chapter.name : '',
      length: chapter ? chapter.length : 0,
      startAt: room.startAt,
      serverNow: now,
      players: [...room.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        d: p.d,
        u: p.u,
        finished: p.finished,
        place: p.place,
        time: p.time,
        ready: p.ready,
      })),
    };
  }
}
