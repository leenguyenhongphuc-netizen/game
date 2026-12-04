// Điều phối giao diện: tiêu đề, sảnh, cốt truyện, trận đấu, kết quả và hồi kết.
// Host (chủ phòng) quyết định nhịp chơi; guest (người vào phòng) làm theo lệnh của host.

import { CHAPTERS, PROLOGUE, epilogueFor } from './sim/levels.js';
import { openRoom, newId, newRoomCode, transportKind } from './net.js';
import { createMatch, formatTime } from './game.js';
import { drawPortrait } from './art/portrait.js';
import { sfx, unlockAudio, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['title', 'lobby', 'story', 'game', 'results', 'ending'];
const TYPE_MS = 26;
const NAME_KEY = 'lxbb-name';

const app = {
  id: newId(),
  name: '',
  mode: null, // 'solo' | 'multi'
  role: null, // 'host' | 'guest'
  code: '',
  transport: null,
  roster: [],
  ci: 0, // chương hiện tại
  results: [], // kết quả từng chương
  match: null,
  story: { lines: [], index: 0, typing: null, full: false, speakerName: null, readyLocal: false, readyRemote: false },
  busy: false,
};

// ---- Tiện ích ------------------------------------------------------------------

function show(name) {
  for (const s of SCREENS) $(`screen-${s}`).classList.toggle('active', s === name);
  document.body.dataset.screen = name;
  if (name === 'title' || name === 'story') startPortraitLoop(name);
  else stopPortraitLoop();
}

let toastTimer = null;
function toast(text, ms = 3200) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function setTitleError(text) {
  $('title-error').textContent = text || '';
}

function cleanName() {
  return $('name').value.trim().slice(0, 16) || 'Khách';
}

async function sendMsg(msg) {
  if (app.transport) app.transport.send(msg);
}

function guestPresent() {
  return app.roster.some((p) => !p.isHost);
}

function hostPresent() {
  return app.roster.some((p) => p.isHost);
}

// ---- Phòng: tạo, vào, rời ------------------------------------------------------

async function leaveRoom() {
  stopMatch();
  if (app.transport) {
    const t = app.transport;
    app.transport = null;
    await t.leave();
  }
  app.mode = null;
  app.role = null;
  app.code = '';
  app.roster = [];
  app.ci = 0;
  app.results = [];
  app.story.readyLocal = false;
  app.story.readyRemote = false;
  show('title');
}

function attachRoom(transport) {
  app.transport = transport;
  transport.onMessage(onMessage);
  transport.onPresence(onRoster);
}

async function createRoom() {
  unlockAudio();
  app.name = cleanName();
  localStorage.setItem(NAME_KEY, app.name);
  setTitleError('');
  app.busy = true;
  try {
    app.code = newRoomCode();
    app.mode = 'multi';
    app.role = 'host';
    attachRoom(await openRoom({ code: app.code, id: app.id, name: app.name, isHost: true }));
    showLobby();
  } catch (err) {
    setTitleError(err.message || 'Không tạo được phòng');
    app.mode = null;
    app.role = null;
  } finally {
    app.busy = false;
  }
}

async function joinRoom() {
  unlockAudio();
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 4) {
    setTitleError('Mã phòng gồm 4 ký tự');
    return;
  }
  app.name = cleanName();
  localStorage.setItem(NAME_KEY, app.name);
  setTitleError('');
  app.busy = true;
  try {
    const transport = await openRoom({ code, id: app.id, name: app.name, isHost: false });
    attachRoom(transport);
    // Chờ danh sách người chơi để chắc có chủ phòng.
    const ok = await waitFor(() => hostPresent(), 4000);
    if (!ok) {
      await leaveRoom();
      setTitleError('Không tìm thấy phòng với mã này');
      return;
    }
    if (app.roster.length > 2) {
      await leaveRoom();
      setTitleError('Phòng đã đủ hai người');
      return;
    }
    app.code = code;
    app.mode = 'multi';
    app.role = 'guest';
    showLobby();
  } catch (err) {
    setTitleError(err.message || 'Không vào được phòng');
    app.transport = null;
  } finally {
    app.busy = false;
  }
}

function startSolo() {
  unlockAudio();
  app.name = cleanName();
  localStorage.setItem(NAME_KEY, app.name);
  setTitleError('');
  app.mode = 'solo';
  app.role = 'host';
  app.code = 'SOLO';
  app.ci = 0;
  app.results = [];
  startStory(0);
}

function waitFor(pred, ms) {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      if (pred()) resolve(true);
      else if (Date.now() - start > ms) resolve(false);
      else setTimeout(tick, 100);
    };
    tick();
  });
}

// Danh sách người chơi thay đổi (presence).
function onRoster(list) {
  const hadGuest = guestPresent();
  app.roster = list;
  if (app.mode !== 'multi') return;
  if (app.role === 'guest' && !hostPresent()) {
    toast('Chủ phòng đã rời phòng');
    leaveRoom();
    return;
  }
  if (app.role === 'host' && hadGuest && !guestPresent()) {
    // Bạn cùng chơi rời đi: dừng ván đang chạy và về sảnh.
    toast('Bạn cùng chơi đã rời phòng');
    if (app.match) {
      stopMatch();
      showLobby();
    }
    app.story.readyRemote = false;
  }
  if (app.role === 'host' && !app.match) {
    if ($('screen-lobby').classList.contains('active')) renderLobby();
  }
}

// ---- Sảnh --------------------------------------------------------------------------

function showLobby() {
  show('lobby');
  renderLobby();
}

function renderLobby() {
  $('lobby-code').textContent = app.code;
  const list = $('lobby-players');
  list.replaceChildren();
  const players = [...app.roster].sort((a, b) => Number(b.isHost) - Number(a.isHost));
  for (const p of players) {
    const li = document.createElement('li');
    const role = document.createElement('span');
    role.className = 'role-chip ' + (p.isHost ? 'host' : 'guest');
    role.textContent = p.isHost ? (app.mode === 'multi' ? 'Hà mã Mập / Thợ Tí' : 'Chủ phòng') : 'Hà mã Bự / Thợ Tèo';
    const name = document.createElement('span');
    name.className = 'pname';
    name.textContent = p.name + (p.id === app.id ? ' (bạn)' : '');
    li.append(role, name);
    list.append(li);
  }
  for (let i = players.length; i < 2; i++) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'Đang chờ bạn cùng chơi...';
    list.append(li);
  }
  const isHost = app.role === 'host';
  const ready = app.mode === 'solo' || guestPresent();
  $('btn-start').hidden = !isHost;
  $('btn-start').disabled = !ready;
  $('lobby-hint').textContent = !isHost
    ? 'Chờ chủ phòng bắt đầu hành trình...'
    : ready
      ? 'Hai người đã có mặt. Bấm bắt đầu để vào cốt truyện.'
      : 'Gửi mã phòng cho bạn bè để họ vào. Cần đủ hai người để bắt đầu.';
  $('lobby-title').textContent = app.mode === 'multi' ? 'Phòng chơi chung' : 'Chơi đơn';
}

// ---- Cốt truyện ----------------------------------------------------------------------

function startStory(ci) {
  app.ci = ci;
  const chapter = CHAPTERS[ci];
  const lines = [...(ci === 0 ? PROLOGUE : []), ...chapter.story];
  app.story.lines = lines;
  app.story.index = 0;
  app.story.readyLocal = false;
  app.story.readyRemote = false;
  $('story-chapter').textContent = `Chương ${chapter.id} · ${chapter.title}`;
  show('story');
  typeLine();
  updateStoryControls();
}

function typeLine() {
  const st = app.story;
  clearInterval(st.typing);
  const line = st.lines[st.index];
  if (!line) return;
  st.speakerName = line.who === 'Người kể' ? null : line.who;
  const el = $('story-text');
  $('story-speaker').textContent = line.who;
  el.textContent = '';
  st.full = false;
  let i = 0;
  st.typing = setInterval(() => {
    i += 1;
    el.textContent = line.text.slice(0, i);
    if (i >= line.text.length) {
      clearInterval(st.typing);
      st.full = true;
    }
  }, TYPE_MS);
  $('story-progress').textContent = `${st.index + 1} / ${st.lines.length}`;
}

function updateStoryControls() {
  const st = app.story;
  const last = st.index >= st.lines.length - 1;
  const waiting = st.readyLocal;
  $('btn-story').hidden = waiting;
  $('btn-story').textContent = last ? 'Sẵn sàng!' : 'Tiếp';
  $('story-wait').hidden = !waiting;
  $('story-wait').textContent = app.mode === 'multi' ? 'Đang chờ bạn cùng chơi sẵn sàng...' : 'Đang chuẩn bị...';
}

function advanceStory() {
  const st = app.story;
  if (st.readyLocal) return;
  if (!st.full) {
    clearInterval(st.typing);
    $('story-text').textContent = st.lines[st.index].text;
    st.full = true;
    return;
  }
  if (st.index < st.lines.length - 1) {
    st.index += 1;
    typeLine();
    updateStoryControls();
    sfx('click');
    return;
  }
  readyUp();
}

function readyUp() {
  const st = app.story;
  st.readyLocal = true;
  updateStoryControls();
  if (app.mode === 'solo') {
    beginCountdown();
    return;
  }
  if (app.role === 'guest') {
    sendMsg({ t: 'ready', ci: app.ci });
  } else {
    maybeGo();
  }
}

// Host: khi cả hai đã sẵn sàng thì phát lệnh bắt đầu với thời điểm chung.
function maybeGo() {
  const st = app.story;
  if (app.role !== 'host' || app.mode !== 'multi') return;
  if (!st.readyLocal || !st.readyRemote || !guestPresent()) return;
  const seed = Math.floor(Math.random() * 1e9);
  const at = Date.now() + 3500;
  sendMsg({ t: 'go', ci: app.ci, seed, at });
  startMatch(app.ci, seed, at);
}

function beginCountdown() {
  // Chơi đơn: bắt đầu ngay với đếm ngược 3 giây.
  startMatch(app.ci, Math.floor(Math.random() * 1e9), Date.now() + 3000);
}

// ---- Trận đấu -------------------------------------------------------------------------

function startMatch(ci, seed, at) {
  stopMatch();
  show('game');
  const canvas = $('game-canvas');
  const isHost = app.role === 'host';
  app.match = createMatch({
    canvas,
    chapter: CHAPTERS[ci],
    seed,
    role: app.role,
    solo: app.mode === 'solo',
    send: (m) => sendMsg(m),
    onEnd: (result) => onMatchEnd(ci, result),
  });
  app.match.start(at);
}

function stopMatch() {
  if (app.match) {
    app.match.destroy();
    app.match = null;
  }
}

function onMatchEnd(ci, result) {
  stopMatch();
  app.results[ci] = result;
  showResults(ci);
}

// ---- Kết quả ----------------------------------------------------------------------

function showResults(ci) {
  show('results');
  const chapter = CHAPTERS[ci];
  const r = app.results[ci];
  $('results-chapter').textContent = `Chương ${chapter.id} · ${chapter.title}`;
  $('results-time').textContent = r ? `Thời gian: ${formatTime(r.time ?? 0)}` : '';
  const stars = r ? r.stars : 0;
  $('results-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  const comment = stars === 3
    ? 'Tuyệt vời! Hai bạn phối hợp ăn ý như một người.'
    : stars === 2
      ? 'Khá lắm! Nhịp hơi lệch chút nhưng vẫn về đích.'
      : 'Về đích là được rồi! Thử lại để ăn thêm sao nhé.';
  $('results-hint').textContent = comment;
  const isHost = app.role === 'host';
  const last = ci === CHAPTERS.length - 1;
  $('btn-next').hidden = !isHost;
  $('btn-next').textContent = last ? 'Xem hồi kết' : 'Chương tiếp theo';
  $('btn-results-lobby').hidden = !isHost;
  $('results-wait').hidden = isHost;
  sfx('win');
}

// ---- Hồi kết ---------------------------------------------------------------------------

function showEnding() {
  show('ending');
  const total = app.results.reduce((s, r) => s + (r ? r.stars : 0), 0);
  $('ending-text').textContent = epilogueFor(total);
  $('ending-stars').textContent = `Tổng sao: ${total} / ${CHAPTERS.length * 3}`;
  const isHost = app.role === 'host' || app.mode === 'solo';
  $('btn-ending-lobby').hidden = !isHost;
  $('ending-hint').hidden = isHost;
}

// ---- Tin nhắn từ host / guest --------------------------------------------------------------

function onMessage(msg) {
  if (!msg || !msg.t) return;
  const isHost = app.role === 'host';
  switch (msg.t) {
    case 'story':
      if (!isHost) startStory(msg.ci);
      break;
    case 'ready':
      if (isHost) {
        app.story.readyRemote = true;
        maybeGo();
      }
      break;
    case 'go':
      if (!isHost) startMatch(msg.ci, msg.seed, msg.at);
      break;
    case 'in':
      if (isHost && app.match) app.match.receiveInput(msg);
      break;
    case 'snap':
      if (!isHost && app.match) app.match.onSnapshot(msg.snap, msg.ev);
      break;
    case 'end':
      if (!isHost && app.match) {
        app.match.onRemoteEnd(msg.result);
        // onMatchEnd được gọi bởi match sau khi kết thúc
      }
      break;
    case 'next':
      break;
    case 'ending':
      if (!isHost) {
        stopMatch();
        showEnding();
      }
      break;
    case 'lobby':
      if (!isHost) {
        stopMatch();
        app.results = [];
        app.ci = 0;
        showLobby();
      }
      break;
  }
}

// ---- Vẽ khung nhân vật ----------------------------------------------------------------

let portraitRaf = 0;
let portraitMode = null;
function startPortraitLoop(name) {
  portraitMode = name;
  cancelAnimationFrame(portraitRaf);
  const loop = (now) => {
    drawPortraitFor(portraitMode, now / 1000);
    portraitRaf = requestAnimationFrame(loop);
  };
  portraitRaf = requestAnimationFrame(loop);
}
function stopPortraitLoop() {
  cancelAnimationFrame(portraitRaf);
}
function drawPortraitFor(which, t) {
  const canvas = which === 'title' ? $('title-art') : $('story-art');
  if (!canvas || !canvas.clientWidth) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (which === 'title') {
    drawPortrait(ctx, w, h, { mode: 'hippo', cast: ['Mập', 'Bự'], speaker: null, t });
  } else {
    const ci = app.ci;
    const chapter = CHAPTERS[ci];
    const speaker = app.story.speakerName;
    drawPortrait(ctx, w, h, { mode: chapter.mode, cast: chapter.cast, speaker, t });
  }
}

// ---- Gắn sự kiện -------------------------------------------------------------------------

function bind() {
  const saved = localStorage.getItem(NAME_KEY);
  if (saved) $('name').value = saved;
  $('name').addEventListener('change', () => localStorage.setItem(NAME_KEY, cleanName()));
  $('code').addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });
  $('code').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinRoom();
  });
  $('btn-create').addEventListener('click', createRoom);
  $('btn-join').addEventListener('click', joinRoom);
  $('btn-solo').addEventListener('click', startSolo);
  $('btn-start').addEventListener('click', () => {
    if (app.role !== 'host') return;
    app.ci = 0;
    app.results = [];
    sendMsg({ t: 'story', ci: 0 });
    startStory(0);
  });
  $('btn-leave').addEventListener('click', leaveRoom);
  $('btn-exit').addEventListener('click', async () => {
    if (app.mode === 'multi' && app.role === 'host' && app.match) {
      toast('Đã thoát ván. Quay về sảnh.');
      stopMatch();
      sendMsg({ t: 'lobby' });
      showLobby();
    } else if (app.mode === 'multi') {
      toast('Đã rời phòng');
      leaveRoom();
    } else {
      stopMatch();
      show('title');
    }
  });
  $('btn-story').addEventListener('click', advanceStory);
  $('story-box').addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    advanceStory();
  });
  window.addEventListener('keydown', (e) => {
    if (!$('screen-story').classList.contains('active')) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      advanceStory();
    }
  });
  $('btn-next').addEventListener('click', () => {
    const next = app.ci + 1;
    if (next < CHAPTERS.length) {
      sendMsg({ t: 'story', ci: next });
      startStory(next);
    } else {
      sendMsg({ t: 'ending' });
      showEnding();
    }
  });
  $('btn-results-lobby').addEventListener('click', () => {
    sendMsg({ t: 'lobby' });
    app.results = [];
    app.ci = 0;
    showLobby();
  });
  $('btn-ending-lobby').addEventListener('click', () => {
    if (app.mode === 'solo') {
      show('title');
      return;
    }
    sendMsg({ t: 'lobby' });
    app.results = [];
    app.ci = 0;
    showLobby();
  });
  $('btn-ending-title').addEventListener('click', () => {
    leaveRoom();
  });
  $('btn-mute').addEventListener('click', () => {
    setMuted(!isMuted());
    $('btn-mute').textContent = isMuted() ? '🔇' : '🔊';
  });
  $('btn-mute').textContent = isMuted() ? '🔇' : '🔊';
  $('btn-results-title').addEventListener('click', leaveRoom);
  $('btn-results-next-solo')?.addEventListener('click', () => {});

  const mode = transportKind();
  $('net-mode').textContent = mode === 'local' ? 'Chế độ: cục bộ (cùng trình duyệt)' : '';
  show('title');
}

bind();
