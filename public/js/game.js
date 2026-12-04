// Điều phối một chương đua: nhận input, chạy mô phỏng (host) hoặc nội suy snapshot (guest),
// phát hiệu ứng và âm thanh từ các sự kiện, và vẽ canvas.
//
// Mô hình host-authoritative: host chạy mô phỏng, guest gửi input, host gửi snapshot cho guest.
// Chế độ solo: một máy điều khiển cả hai bên.

import { buildHippoLayout, createHippoState, stepHippo, hippoStars, HIPPO } from './sim/hippo.js';
import { buildGlassLayout, createGlassState, stepGlass, glassStars, GLASS } from './sim/glass.js';
import { renderHippo, puffAnchor, project, camFor, W as HW, H as HH } from './art/hippo-view.js';
import { renderGlass, W as GW, H as GH } from './art/glass-view.js';
import { FX } from './fx.js';
import { sfx, unlockAudio } from './audio.js';
import { label } from './art/draw.js';

const TICK = 1 / 60;
const SNAP_EVERY = 2; // gửi snapshot mỗi 2 tick (30 lần/giây)

export function createMatch({ canvas, chapter, seed, role, solo = false, send, onEnd, onFail }) {
  const isHost = role === 'host';
  const localSide = solo ? null : isHost ? 'L' : 'R';
  const ctx = canvas.getContext('2d');
  const fx = new FX();
  const hudTime = document.getElementById('hud-time');
  const hudFill = document.getElementById('hud-fill');
  const hudChapter = document.getElementById('hud-chapter');
  const hudBrief = document.getElementById('hud-brief');
  const hudTeam = document.getElementById('hud-team');
  if (hudChapter) hudChapter.textContent = `Chương ${chapter.id}: ${chapter.title}`;
  if (hudBrief) {
    hudBrief.textContent = chapter.brief;
    hudBrief.classList.add('show');
    setTimeout(() => hudBrief.classList.remove('show'), 4500);
  }
  if (hudTeam) hudTeam.textContent = solo ? 'Chơi đơn: điều khiển cả hai bên' : isHost ? 'Bạn: bên trái' : 'Bạn: bên phải';

  const isHippo = chapter.mode === 'hippo';
  const layout = isHippo
    ? buildHippoLayout({ seed, length: chapter.length, difficulty: chapter.difficulty })
    : buildGlassLayout({ seed, length: chapter.length, difficulty: chapter.difficulty });
  const length = layout.length;

  // Trạng thái mô phỏng (host) hoặc trạng thái đã nội suy để vẽ (guest).
  let sim = isHost ? (isHippo ? createHippoState(layout) : createGlassState(layout)) : null;
  let vs = isHippo
    ? { s: 0, e: 0, phi: 0, v: HIPPO.V_START, stun: 0, t: 0, finished: false, puffL: 0, puffR: 0 }
    : { x: 60, L: { y: 0 }, R: { y: 0 }, health: GLASS.HEALTH, cracks: 0, stall: 0, respawn: 0, t: 0, blocked: { L: false, R: false }, finished: false, puffL: 0, puffR: 0 };
  let target = null; // snapshot mới nhất từ host (guest)
  let goAt = Infinity;
  let simAcc = 0;
  let tickCount = 0;
  let pendingEvents = [];
  const queue = [];
  let raf = 0;
  let lastNow = performance.now();
  let t = 0; // thời gian hiển thị
  let finishAt = null;
  let ended = false;
  let destroyed = false;
  let lastTimerText = '';
  let tickStarted = false;

  // ---- Hiệu ứng từ sự kiện ----------------------------------------------------
  function viewEvent(name) {
    if (isHippo) {
      if (name === 'puffL' || name === 'puffR') {
        const side = name.slice(-1);
        vs[name === 'puffL' ? 'puffL' : 'puffR'] = 0.25;
        sfx(name);
        const a = puffAnchor(vs, side);
        if (a) fx.puff(a.x, a.y, a.dx, a.dy, side === 'L' ? '#ffe9f2' : '#e6fbff', 8);
      } else if (name === 'co') {
        sfx('co');
        const a = puffAnchor(vs, 'L');
        if (a) {
          fx.text(a.ringX, a.ringY - a.rx * 0.9, 'Cùng xì!', '#ffe45c', 38);
          fx.burst(a.ringX, a.ringY - a.rx * 0.2, 14, ['#ffe45c', '#ff8fb0', '#8fe6ff'], { speed: 220, size: 5 });
        }
      } else if (name === 'rock') {
        sfx('rock');
        fx.shake(10, 0.35);
        const c = project(vs.s, vs.e, camFor(vs));
        if (c) {
          fx.text(c.x, c.y - 90, 'Bốp!', '#ff6b9a', 44);
          fx.burst(c.x, c.y - 20, 16, ['#c9c3ea', '#7d8aa6', '#ffffff'], { speed: 260, size: 5, gravity: 900 });
        }
      } else if (name === 'slime') {
        sfx('slime');
        const c = project(vs.s, vs.e, camFor(vs));
        if (c) {
          fx.text(c.x, c.y - 80, 'Nhớt xanh!', '#7CFF3B', 34);
          fx.burst(c.x, c.y - 10, 12, ['#7CFF3B', '#d9ff9a'], { speed: 160, size: 6, gravity: 500 });
        }
      } else if (name === 'whirl') {
        sfx('whirl');
        const c = project(vs.s, vs.e, camFor(vs));
        if (c) fx.text(c.x, c.y - 90, 'Xoáy nước!', '#8fe6ff', 30);
      } else if (name === 'bank') {
        sfx('bank');
        fx.shake(5, 0.2);
      } else if (name === 'finish') {
        sfx('finish');
        const c = project(vs.s, vs.e, camFor(vs));
        if (c) fx.text(c.x, c.y - 140, 'Về đích!', '#ffe45c', 64, 2);
        fx.burst(HW / 2, HH / 2, 40, ['#ffe45c', '#ff8fb0', '#8fe6ff', '#7CFF3B'], { speed: 380, size: 7, gravity: 300 });
      }
    } else {
      if (name === 'jumpL' || name === 'jumpR') {
        sfx(name);
        fx.burst(GW / 2 + (name === 'jumpL' ? -20 : 20), GH - 60, 6, ['#e8b86a', '#f6d89a'], { speed: 120, size: 4, gravity: 500 });
      } else if (name === 'landL' || name === 'landR') {
        sfx(name);
        fx.burst(GW / 2 + (name === 'landL' ? -20 : 20), GH - 60, 8, ['#e8b86a', '#f6d89a'], { speed: 140, size: 4, gravity: 600 });
      } else if (name === 'bump') {
        sfx('bump');
        fx.shake(8, 0.25);
        fx.text(GW / 2, 200, 'Ui da!', '#ff6b9a', 40);
      } else if (name === 'crack') {
        sfx('crack');
        fx.shake(6, 0.2);
        fx.text(GW / 2, 180, 'Nứt rồi!', '#ff6b9a', 40);
        fx.burst(GW / 2, 300, 18, ['#bff0ff', '#ffffff', '#8fe6ff'], { speed: 260, size: 7, gravity: 900, type: 'shard', life: 1.0 });
      } else if (name === 'shatter') {
        sfx('shatter');
        fx.shake(14, 0.5);
        fx.text(GW / 2, 180, 'Vỡ kính!', '#ff6b9a', 48);
        fx.burst(GW / 2, 300, 40, ['#bff0ff', '#ffffff', '#8fe6ff'], { speed: 420, size: 8, gravity: 900, type: 'shard', life: 1.4 });
      } else if (name === 'fall') {
        sfx('fall');
        fx.shake(12, 0.4);
        fx.text(GW / 2, 220, 'Ối!', '#ff6b9a', 52);
      } else if (name === 'checkpoint') {
        sfx('checkpoint');
        fx.text(GW / 2, 160, 'Điểm dừng!', '#ffe45c', 36);
      } else if (name === 'restart') {
        sfx('restart');
        fx.text(GW / 2, 160, 'Thử lại nào!', '#ffffff', 34);
      } else if (name === 'finish') {
        sfx('finish');
        fx.text(GW / 2, 160, 'Về đích!', '#ffe45c', 64, 2);
      }
    }
  }

  function handleEvents(list) {
    for (const name of list) viewEvent(name);
  }

  // ---- Input -----------------------------------------------------------------
  function act(side, kind) {
    if (ended) return;
    unlockAudio();
    if (isHost) {
      queue.push({ side, kind });
    } else {
      send({ t: 'in', side, k: kind });
    }
  }

  // Bên nào do máy này điều khiển.
  function sidesFor(keySide) {
    if (solo) return keySide === 'both' ? ['L', 'R'] : [keySide];
    return localSide ? [localSide] : [];
  }

  const keyMap = {
    KeyA: 'L',
    ArrowLeft: 'L',
    KeyL: 'R',
    ArrowRight: 'R',
    Space: 'both',
    Enter: 'both',
    KeyF: 'both',
    ArrowUp: 'both',
    KeyW: 'both',
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    const k = keyMap[e.code];
    if (!k) return;
    e.preventDefault();
    const kind = isHippo ? 'puff' : 'jump';
    if (solo) {
      for (const s of k === 'both' ? ['L', 'R'] : [k]) act(s, kind);
    } else {
      // Nhiều người: mọi phím đều là nút của bên mình.
      for (const s of sidesFor('mine')) act(s, kind);
    }
  }
  window.addEventListener('keydown', onKeyDown);

  // Nút chạm trên màn hình.
  const touchHandlers = [];
  const bindTouch = (id, side) => {
    const el = document.getElementById(id);
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      const sides = solo ? [side] : sidesFor('mine');
      for (const s of sides) act(s, isHippo ? 'puff' : 'jump');
    };
    el.addEventListener('pointerdown', down);
    touchHandlers.push([el, down]);
  };
  bindTouch('btn-left', 'L');
  bindTouch('btn-right', 'R');
  bindTouch('btn-me', 'mine');
  document.getElementById('touch-solo')?.classList.toggle('hidden', !solo);
  document.getElementById('touch-team')?.classList.toggle('hidden', solo);
  const meEl = document.getElementById('btn-me-label');
  if (meEl) meEl.textContent = isHippo ? 'XÌ HƠI' : 'NHẢY';

  // ---- Vòng đời -------------------------------------------------------------
  function start(at) {
    goAt = at;
  }

  function snapshotFromSim() {
    if (isHippo) {
      return {
        k: 'h',
        t: sim.t,
        s: sim.s,
        e: sim.e,
        phi: sim.phi,
        v: sim.v,
        stun: sim.stun,
        hits: sim.hits,
        finished: sim.finished,
      };
    }
    return {
      k: 'g',
      t: sim.t,
      x: sim.x,
      Ly: sim.L.y,
      Ry: sim.R.y,
      health: sim.health,
      cracks: sim.cracks,
      stall: sim.stall,
      respawn: sim.respawn,
      blocked: { ...sim.blocked },
      finished: sim.finished,
    };
  }

  function applySnapshotToView(snap) {
    if (snap.k === 'h') {
      vs.s = snap.s;
      vs.e = snap.e;
      vs.phi = snap.phi;
      vs.v = snap.v;
      vs.stun = snap.stun;
      vs.t = snap.t;
      vs.finished = snap.finished;
    } else {
      vs.x = snap.x;
      vs.L = { y: snap.Ly };
      vs.R = { y: snap.Ry };
      vs.health = snap.health;
      vs.cracks = snap.cracks;
      vs.stall = snap.stall;
      vs.respawn = snap.respawn;
      vs.blocked = snap.blocked;
      vs.t = snap.t;
      vs.finished = snap.finished;
    }
  }

  // Guest nhận snapshot từ host.
  function onSnapshot(snap, events) {
    target = snap;
    if (events?.length) handleEvents(events);
  }

  // Guest nhận kết quả từ host.
  function onRemoteEnd(result) {
    if (ended) return;
    ended = true;
    setTimeout(() => {
      if (!destroyed) onEnd(result);
    }, 1800);
  }

  // Host: tiến mô phỏng theo bước cố định.
  function simStep(now) {
    const events = [];
    if (isHippo) {
      const puffs = [];
      for (const a of queue.splice(0)) {
        if (a.kind === 'puff') puffs.push(a.side);
      }
      events.push(...stepHippo(sim, TICK, puffs));
    } else {
      const jumps = [];
      for (const a of queue.splice(0)) {
        if (a.kind === 'jump') jumps.push(a.side);
      }
      events.push(...stepGlass(sim, TICK, jumps));
    }
    tickCount++;
    if (events.length) {
      pendingEvents.push(...events);
      handleEvents(events);
    }
    if (tickCount % SNAP_EVERY === 0) {
      const ev = pendingEvents;
      pendingEvents = [];
      send({ t: 'snap', snap: snapshotFromSim(), ev });
    }
    if (sim.finished && finishAt === null) {
      finishAt = now;
      const stars = isHippo ? hippoStars(sim) : glassStars(sim);
      const result = { stars, time: sim.finishT, chapter: chapter.id, cracks: sim.cracks ?? 0, hits: sim.hits ?? 0 };
      setTimeout(() => {
        if (destroyed || ended) return;
        ended = true;
        send({ t: 'end', result });
        onEnd(result);
      }, 2000);
    }
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    t += dt;
    fx.update(dt);

    const wall = Date.now();
    if (isHost) {
      if (wall >= goAt && !sim.finished) {
        if (!tickStarted) {
          tickStarted = true;
          sfx('go');
        }
        simAcc += dt;
        while (simAcc >= TICK) {
          simStep(now);
          simAcc -= TICK;
        }
      }
      // Host vẽ trực tiếp từ mô phỏng, mượt ở 60 khung hình/giây.
      applySnapshotToView(snapshotFromSim());
    } else if (target) {
      // Nội suy về phía snapshot mới nhất.
      const k = 0.4;
      if (target.k === 'h') {
        vs.s += (target.s - vs.s) * k;
        vs.e += (target.e - vs.e) * k;
        vs.phi += (target.phi - vs.phi) * k;
        vs.v += (target.v - vs.v) * k;
        vs.stun = target.stun;
        vs.finished = target.finished;
        vs.t = target.t;
      } else {
        vs.x += (target.x - vs.x) * k;
        vs.L.y += (target.Ly - vs.L.y) * k;
        vs.R.y += (target.Ry - vs.R.y) * k;
        vs.health = target.health;
        vs.cracks = target.cracks;
        vs.stall = target.stall;
        vs.respawn = target.respawn;
        vs.blocked = target.blocked;
        vs.t = target.t;
        vs.finished = target.finished;
      }
    }
    vs.puffL = Math.max(0, vs.puffL - dt);
    vs.puffR = Math.max(0, vs.puffR - dt);
    vs.blink = Math.sin(t * 2.3) > 0.97;
    updateHud(wall);
  }

  function updateHud(wall) {
    const cur = isHippo ? vs.s : vs.x;
    const pct = Math.max(0, Math.min(1, cur / length));
    if (hudFill) hudFill.style.width = `${(pct * 100).toFixed(1)}%`;
    const elapsed = Math.max(0, (wall - (goAt === Infinity ? wall : goAt)) / 1000);
    const txt = formatTime(elapsed);
    if (txt !== lastTimerText && hudTime) {
      hudTime.textContent = txt;
      lastTimerText = txt;
    }
  }

  function drawCountdown(wall) {
    if (wall >= goAt) {
      const since = (wall - goAt) / 1000;
      if (since < 0.8) {
        label(ctx, 'GO!', GW / 2, GH / 2, 120 * (1 + Math.max(0, 0.8 - since)), '#ffe45c');
      }
      return;
    }
    const left = Math.ceil((goAt - wall) / 1000);
    const k = ((goAt - wall) / 1000) % 1;
    label(ctx, String(left), GW / 2, GH / 2, 130 * (0.9 + k * 0.3), '#ffffff');
  }

  function frame(now) {
    if (destroyed) return;
    tick(now);
    const wall = Date.now();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    // Vẽ vào hệ toạ độ logic 960x540 và co giãn theo canvas
    const scale = Math.min(cw / (isHippo ? HW : GW), ch / (isHippo ? HH : GH));
    const ox = (cw - (isHippo ? HW : GW) * scale) / 2;
    const oy = (ch - (isHippo ? HH : GH) * scale) / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, isHippo ? HW : GW, isHippo ? HH : GH);
    ctx.clip();
    if (isHippo) {
      renderHippo(ctx, vs, layout, fx, t, { leftColor: '#a9a2d6', rightColor: '#9edcc8' });
    } else {
      renderGlass(ctx, vs, layout, fx, t);
    }
    drawCountdown(wall);
    ctx.restore();
    raf = requestAnimationFrame(frame);
  }

  // Dừng: gỡ mọi lắng nghe và vòng lặp.
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKeyDown);
    for (const [el, down] of touchHandlers) el.removeEventListener('pointerdown', down);
    if (hudBrief) hudBrief.classList.remove('show');
  }

  raf = requestAnimationFrame(frame);

  // Thay đổi kích thước canvas theo khung hiển thị.
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  resize();
  window.addEventListener('resize', resize);
  return {
    start,
    onSnapshot,
    onRemoteEnd,
    receiveInput(msg) {
      if (!isHost) return;
      if (ended || finishAt !== null) return;
      if (msg.side === 'L' || msg.side === 'R') queue.push({ side: msg.side, kind: msg.k });
    },
    get isHost() {
      return isHost;
    },
    get layout() {
      return layout;
    },
    destroy() {
      window.removeEventListener('resize', resize);
      destroy();
    },
  };
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}
