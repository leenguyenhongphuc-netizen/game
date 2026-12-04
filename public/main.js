// Giao diện: các màn hình, kết nối WebSocket và điều phối màn đua.

import { CHAPTERS, PROLOGUE, epilogueFor } from '../shared/chapters.js';
import { Race, formatTime } from './race.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['title', 'lobby', 'story', 'race', 'results', 'ending'];
const TYPE_MS = 28;
const NAME_KEY = 'lxbb-name';

const state = {
  id: null,
  room: null,
  race: null,
  pendingSolo: false,
  storyKey: null,
  storyLines: [],
  storyIndex: 0,
  storyTyping: null,
  storyFull: false,
  readySent: false,
  lastPlace: null,
  lastRoomKey: null,
  offset: 0,
  ws: null,
};

// ---- Tiện ích ----------------------------------------------------------------

function showScreen(name) {
  for (const s of SCREENS) $(`screen-${s}`).classList.toggle('active', s === name);
}

let toastTimer = null;
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function send(msg) {
  if (state.ws && state.ws.readyState === WebSocket.OPEN) {
    state.ws.send(JSON.stringify(msg));
    return true;
  }
  toast('Chưa kết nối được tới máy chủ');
  return false;
}

function cleanName() {
  return $('name').value.trim() || 'Khách';
}

function setError(text) {
  $('title-error').textContent = text || '';
}

function destroyRace() {
  if (state.race) {
    state.race.destroy();
    state.race = null;
  }
}

function resetToTitle() {
  destroyRace();
  state.room = null;
  state.storyKey = null;
  state.lastRoomKey = null;
  state.readySent = false;
  showScreen('title');
}

// ---- Kết nối -----------------------------------------------------------------

function connect() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${location.host}/ws`);
  state.ws = ws;
  ws.addEventListener('message', (ev) => {
    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    onMessage(msg);
  });
  ws.addEventListener('close', () => {
    if (state.ws !== ws) return;
    state.ws = null;
    resetToTitle();
    setError('Mất kết nối với máy chủ. Tải lại trang để thử lại.');
  });
}

function onMessage(msg) {
  switch (msg.t) {
    case 'hello':
      state.id = msg.id;
      break;
    case 'joined':
      setError('');
      if (state.pendingSolo) {
        state.pendingSolo = false;
        send({ t: 'start' });
      }
      break;
    case 'left':
      resetToTitle();
      break;
    case 'room':
      handleRoom(msg.room);
      break;
    case 'error':
      state.pendingSolo = false;
      if (state.room === null) setError(msg.message);
      toast(msg.message);
      break;
  }
}

// ---- Sảnh và phòng ---------------------------------------------------------------

function handleRoom(room) {
  state.room = room;
  state.offset = room.serverNow - Date.now();
  const me = room.players.find((p) => p.id === state.id);
  if (!me) return;

  if (room.phase !== 'story') {
    state.storyKey = null;
    clearInterval(state.storyTyping);
  }

  switch (room.phase) {
    case 'lobby':
      destroyRace();
      state.readySent = false;
      renderLobby(room);
      showScreen('lobby');
      break;
    case 'story':
      destroyRace();
      renderStory(room, me);
      showScreen('story');
      break;
    case 'countdown':
    case 'race':
      // Hiện màn đua trước khi dựng 3D để canvas đo đúng kích thước.
      showScreen('race');
      ensureRace(room);
      if (state.race) state.race.setPlayers(room.players);
      break;
    case 'results':
      destroyRace();
      renderResults(room, me);
      showScreen('results');
      break;
    case 'ending':
      destroyRace();
      renderEnding(room);
      showScreen('ending');
      break;
  }
}

function renderLobby(room) {
  $('lobby-code').textContent = room.code;
  const list = $('lobby-players');
  list.replaceChildren();
  for (const p of room.players) {
    const li = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = ['#ff5d73', '#ffb545', '#5ee06b', '#4cc9f0', '#b388ff', '#ff8fd0'][p.color % 6];
    const name = document.createElement('span');
    name.className = 'pname';
    name.textContent = p.name;
    li.append(dot, name);
    if (p.id === room.host) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'Chủ phòng';
      li.append(badge);
    }
    if (p.id === state.id) {
      const me = document.createElement('span');
      me.className = 'badge me';
      me.textContent = 'Bạn';
      li.append(me);
    }
    list.append(li);
  }
  $('lobby-count').textContent = `(${room.players.length}/6)`;
  const isHost = room.host === state.id;
  $('btn-start').hidden = !isHost;
  $('lobby-hint').textContent = isHost
    ? (room.players.length === 1 ? 'Bạn có thể chơi một mình hoặc chờ bạn bè vào.' : 'Khi mọi người đã sẵn sàng, bấm bắt đầu.')
    : 'Chờ chủ phòng bắt đầu hành trình...';
}

function storyLinesFor(chapterIndex) {
  const chapter = CHAPTERS[chapterIndex];
  return [...(chapterIndex === 0 ? PROLOGUE : []), ...chapter.story];
}

function renderStory(room, me) {
  const key = `${room.code}:${room.chapter}`;
  if (state.storyKey !== key) {
    state.storyKey = key;
    state.storyLines = storyLinesFor(room.chapter);
    state.storyIndex = 0;
    state.readySent = me.ready;
    $('story-chapter').textContent = `Chương ${room.chapter + 1}: ${room.chapterName}`;
    startTyping();
  }
  const waiting = state.readySent || me.ready;
  $('btn-story').hidden = waiting;
  $('story-wait').hidden = !waiting;
}

function startTyping() {
  clearInterval(state.storyTyping);
  const full = state.storyLines[state.storyIndex] ?? '';
  const el = $('story-text');
  let i = 0;
  el.textContent = '';
  state.storyFull = false;
  updateStoryButton();
  state.storyTyping = setInterval(() => {
    i += 1;
    el.textContent = full.slice(0, i);
    if (i >= full.length) {
      clearInterval(state.storyTyping);
      state.storyFull = true;
    }
  }, TYPE_MS);
}

function advanceStory() {
  if (!state.storyFull) {
    clearInterval(state.storyTyping);
    $('story-text').textContent = state.storyLines[state.storyIndex] ?? '';
    state.storyFull = true;
    return;
  }
  if (state.storyIndex < state.storyLines.length - 1) {
    state.storyIndex += 1;
    startTyping();
    return;
  }
  if (!state.readySent) {
    state.readySent = true;
    send({ t: 'ready' });
    $('btn-story').hidden = true;
    $('story-wait').hidden = false;
  }
}

function updateStoryButton() {
  const last = state.storyIndex >= state.storyLines.length - 1;
  $('btn-story').textContent = last ? 'Sẵn sàng!' : 'Tiếp';
  $('story-progress').textContent = `${state.storyIndex + 1} / ${state.storyLines.length}`;
}

function ensureRace(room) {
  if (state.race && state.race.chapterIndex === room.chapter) return;
  destroyRace();
  state.race = new Race($('race-stage'), {
    chapterIndex: room.chapter,
    selfId: state.id,
    goAt: room.startAt - state.offset,
    send: (s) => send({ t: 'state', d: s.d, u: s.u }),
    notify: (text, ms) => flashMsg(text, ms),
    onFinish: () => {},
  });
}

let msgTimer = null;
function flashMsg(text, ms = 1400) {
  const el = $('hud-msg');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function renderResults(room, me) {
  const chapter = CHAPTERS[room.chapter];
  $('results-chapter').textContent = `Chương ${room.chapter + 1}: ${chapter.name}`;
  if (room.chapter === CHAPTERS.length - 1) state.lastPlace = me.place;

  const sorted = [...room.players].sort((a, b) => {
    if (a.place != null && b.place != null) return a.place - b.place;
    if (a.place != null) return -1;
    if (b.place != null) return 1;
    return b.d - a.d;
  });
  const tbody = $('results-table').querySelector('tbody');
  tbody.replaceChildren();
  sorted.forEach((p, i) => {
    const tr = document.createElement('tr');
    if (p.id === state.id) tr.className = 'me';
    const rank = p.place != null ? p.place : '—';
    const time = p.place != null ? formatTime(p.time / 1000) : 'Chưa về đích';
    for (const cell of [rank, p.name, time]) {
      const td = document.createElement('td');
      td.textContent = cell;
      tr.append(td);
    }
    tbody.append(tr);
  });

  const isHost = room.host === state.id;
  const isLast = room.chapter === CHAPTERS.length - 1;
  $('btn-next').hidden = !isHost;
  $('btn-to-lobby').hidden = !isHost;
  $('btn-next').textContent = isLast ? 'Xem hồi kết' : 'Chương tiếp theo';
  $('results-hint').textContent = isHost ? '' : 'Chờ chủ phòng tiếp tục...';
}

function renderEnding(room) {
  $('ending-text').textContent = epilogueFor(state.lastPlace ?? 4);
  const isHost = room.host === state.id;
  $('btn-ending-lobby').hidden = !isHost;
  $('ending-hint').hidden = isHost;
}

// ---- Gắn sự kiện -------------------------------------------------------------

function bindUi() {
  const savedName = localStorage.getItem(NAME_KEY);
  if (savedName) $('name').value = savedName;
  $('name').addEventListener('change', () => localStorage.setItem(NAME_KEY, cleanName()));

  $('code').addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });
  $('code').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('btn-join').click();
  });

  $('btn-create').addEventListener('click', () => {
    localStorage.setItem(NAME_KEY, cleanName());
    setError('');
    send({ t: 'create', name: cleanName() });
  });

  $('btn-join').addEventListener('click', () => {
    const code = $('code').value.trim();
    if (code.length !== 4) {
      setError('Mã phòng gồm 4 ký tự');
      return;
    }
    localStorage.setItem(NAME_KEY, cleanName());
    setError('');
    send({ t: 'join', code, name: cleanName() });
  });

  $('btn-solo').addEventListener('click', () => {
    localStorage.setItem(NAME_KEY, cleanName());
    setError('');
    state.pendingSolo = true;
    send({ t: 'create', name: cleanName() });
  });

  $('btn-leave').addEventListener('click', () => send({ t: 'leave' }));
  $('btn-exit-race').addEventListener('click', () => send({ t: 'leave' }));
  $('btn-start').addEventListener('click', () => send({ t: 'start' }));
  $('btn-next').addEventListener('click', () => send({ t: 'next' }));
  $('btn-to-lobby').addEventListener('click', () => send({ t: 'lobby' }));
  $('btn-ending-lobby').addEventListener('click', () => send({ t: 'lobby' }));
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
}

bindUi();
connect();
