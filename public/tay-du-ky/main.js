// Luồng game: đăng nhập → giới thiệu → chọn nhân vật → bản đồ 81 kiếp → màn chơi.
// Tiến trình (tên, nhân vật, kiếp đã qua, điểm lưu) được lưu trong localStorage của trình duyệt.
import { loadCharacter } from './characters.js';
import { createLevel } from './game.js';
import { bindKeys, bindTouch, input } from './input.js';

const SAVE_KEY = 'tdk-save-v1';
const PLAYABLE = new Set(['luu-sa-ha']);
const CHAR_EMO = { tangseng: '🧘', wukong: '🐵', bajie: '🐷', shaseng: '🧔', bailongma: '🐴' };
const INTRO = [
  'Ngày xưa, có một vị cao tăng tên Đường Tăng. Được Đức Phật giao sứ mệnh, Người lên đường sang Tây Thiên thỉnh kinh về cứu chúng sinh.',
  'Trên đường đi, Đường Tăng kết bạn với những người đồng hành: Ngộ Không đầy phép thần thông, Bát Giới hay than thở nhưng khoẻ, Sa Tăng trầm lặng và đáng tin, và Bạch Long Mã, con ngựa vốn là thái tử rồng.',
  'Con đường có tám mươi mốt kiếp nạn. Không ai vượt qua một mình được. Mỗi kiếp là một việc phải làm cùng nhau: kéo ván, chặn đá, giữ dây, dẫn đường.',
  'Bạn sẽ vào vai một trong năm thầy trò. Hãy chọn người bạn muốn làm, rồi cùng cả nhóm vượt kiếp nạn đầu tiên: Lưu Sa hà.',
];
const LUU_SA_GOAL = 'Ngộ Không kéo ván qua sông. Bát Giới đẩy đá chặn đầu ván. Sa Tăng giữ đầu ván bên kia. Đường Tăng đi qua (hoặc cưỡi Bạch Long Mã).';

const $ = (id) => document.getElementById(id);
let trials = [];
let chars = {};
let save = loadSave();
let levelInstance = null;
let loadedChars = null;
let currentTrial = null;
let introIndex = 0;
let toastTimer = 0;

// ---------- Lưu tiến trình ----------
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Trình duyệt chặn localStorage: chơi không lưu được
  }
  return { profile: null, levels: {} };
}
function writeSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    toast('Không lưu được tiến trình trên trình duyệt này.');
  }
}
function levelSave(id) {
  if (!save.levels[id]) save.levels[id] = { done: false, best: null, cp: null };
  return save.levels[id];
}

// ---------- Tiện ích ----------
function show(id) {
  for (const el of document.querySelectorAll('.screen')) el.classList.toggle('active', el.id === id);
}
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// ---------- Đăng nhập ----------
function setupLogin() {
  const name = save.profile?.name;
  if (name) {
    $('btn-continue').hidden = false;
    $('btn-continue').textContent = `Tiếp tục với ${name}`;
    $('login-name').value = name;
  }
  $('btn-login').addEventListener('click', () => {
    const v = $('login-name').value.trim();
    if (v.length < 2) {
      $('login-msg').textContent = 'Tên cần ít nhất 2 ký tự.';
      return;
    }
    save.profile = { name: v, character: save.profile?.character ?? null, introSeen: save.profile?.introSeen ?? false };
    writeSave();
    afterLogin();
  });
  $('btn-continue').addEventListener('click', afterLogin);
  $('login-name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('btn-login').click();
  });
}

function afterLogin() {
  if (!save.profile.introSeen) startIntro();
  else if (!save.profile.character) showSelect();
  else showMap();
}

// ---------- Giới thiệu ----------
function startIntro() {
  introIndex = 0;
  show('s-intro');
  renderIntro();
}
function renderIntro() {
  $('intro-count').textContent = `Lời mở đầu ${introIndex + 1}/${INTRO.length}`;
  $('intro-text').textContent = INTRO[introIndex];
  $('btn-next').textContent = introIndex === INTRO.length - 1 ? 'Chọn nhân vật' : 'Tiếp';
}
function finishIntro() {
  save.profile.introSeen = true;
  writeSave();
  showSelect();
}
function setupIntro() {
  $('btn-next').addEventListener('click', () => {
    if (introIndex < INTRO.length - 1) {
      introIndex += 1;
      renderIntro();
    } else {
      finishIntro();
    }
  });
  $('btn-skip').addEventListener('click', finishIntro);
}

// ---------- Chọn nhân vật ----------
let pickedChar = null;
function showSelect() {
  pickedChar = save.profile.character;
  const grid = $('char-grid');
  grid.innerHTML = '';
  for (const kind of Object.keys(chars)) {
    const c = chars[kind];
    const btn = document.createElement('button');
    btn.className = 'char';
    btn.dataset.kind = kind;
    btn.innerHTML = `<div class="emo">${CHAR_EMO[kind]}</div><div class="nm">${c.name}</div><span class="role">${c.role}</span><div class="skill">${c.skill}</div>`;
    btn.addEventListener('click', () => {
      pickedChar = kind;
      refreshSelect();
    });
    grid.appendChild(btn);
  }
  refreshSelect();
  show('s-select');
}
function refreshSelect() {
  for (const el of document.querySelectorAll('#char-grid .char')) {
    el.classList.toggle('on', el.dataset.kind === pickedChar);
  }
  $('btn-confirm-char').disabled = !pickedChar;
}
function setupSelect() {
  $('btn-confirm-char').addEventListener('click', () => {
    save.profile.character = pickedChar;
    writeSave();
    showMap();
  });
}

// ---------- Bản đồ ----------
function showMap() {
  const grid = $('map-grid');
  grid.innerHTML = '';
  let doneCount = 0;
  for (const t of trials) {
    const sv = save.levels[t.id];
    const isDone = !!sv?.done;
    if (isDone) doneCount += 1;
    const btn = document.createElement('button');
    let cls = 'node';
    let label = '';
    if (t.status !== 'verified') {
      cls += ' todo';
      label = '?';
    } else if (!PLAYABLE.has(t.id)) {
      cls += ' locked';
      label = t.order;
    } else {
      cls += isDone ? ' done' : ' open';
      label = t.order;
    }
    btn.className = cls;
    btn.innerHTML = `${label}<small>${t.status === 'verified' ? t.name : 'Chưa xác minh'}</small>`;
    btn.title = t.name;
    if (cls.includes('open') || cls.includes('done')) {
      btn.addEventListener('click', () => openBrief(t));
    }
    grid.appendChild(btn);
  }
  const playable = [...PLAYABLE].length;
  $('map-sub').textContent = `Đã qua ${doneCount}/81 kiếp · Bản demo mở ${playable} kiếp`;
  show('s-map');
}
function setupMap() {
  $('btn-change-char').addEventListener('click', showSelect);
  $('btn-logout').addEventListener('click', () => {
    save.profile.name = '';
    writeSave();
    $('login-name').value = '';
    $('btn-continue').hidden = true;
    show('s-login');
  });
}

// ---------- Thông tin kiếp nạn ----------
function openBrief(t) {
  currentTrial = t;
  $('brief-no').textContent = `Kiếp nạn ${t.order} / 81`;
  $('brief-title').textContent = t.name;
  $('brief-story').textContent = t.story;
  $('brief-goal').textContent = LUU_SA_GOAL;
  const sv = levelSave(t.id);
  const hasCp = !!sv.cp && !sv.done;
  $('brief-save').textContent = sv.done
    ? `Đã qua${sv.best != null ? ` · Thời gian tốt nhất ${fmtTime(sv.best)}` : ''}`
    : hasCp
      ? `Điểm lưu: ${sv.cp.name}`
      : 'Chưa có điểm lưu.';
  $('btn-continue-cp').hidden = !hasCp;
  $('btn-restart-level').hidden = !hasCp && !sv.done;
  show('s-brief');
}
function setupBrief() {
  $('btn-back-map').addEventListener('click', showMap);
  $('btn-play').addEventListener('click', () => enterLevel(false));
  $('btn-continue-cp').addEventListener('click', () => enterLevel(false));
  $('btn-restart-level').addEventListener('click', () => {
    levelSave(currentTrial.id).cp = null;
    writeSave();
    enterLevel(true);
  });
}

// ---------- Màn chơi ----------
async function ensureCharacters() {
  if (loadedChars) return loadedChars;
  show('s-loading');
  $('loading-text').textContent = 'Đang tải nhân vật 3D...';
  const kinds = Object.keys(chars);
  const loaded = {};
  for (const kind of kinds) {
    loaded[kind] = await loadCharacter(kind);
  }
  loadedChars = loaded;
  return loaded;
}

async function enterLevel(fresh) {
  const t = currentTrial;
  let chars3d;
  try {
    chars3d = await ensureCharacters();
  } catch (err) {
    console.error(err);
    show('s-brief');
    toast('Không tải được nhân vật 3D. Kiểm tra kết nối rồi thử lại.');
    return;
  }
  show('s-game');
  $('hud-title').textContent = `${t.order}. ${t.name}`;

  if (levelInstance) levelInstance.destroy();
  const sv = levelSave(t.id);
  levelInstance = createLevel({
    container: $('game-host'),
    characters: chars3d,
    onCheckpoint: (cp) => {
      sv.cp = cp;
      writeSave();
    },
    onWin: ({ time, falls }) => {
      sv.done = true;
      sv.cp = null;
      if (sv.best == null || time < sv.best) sv.best = time;
      writeSave();
      $('win-text').textContent = `Thời gian ${fmtTime(time)}. Số lần rơi xuống sông: ${falls}.`;
      $('win').hidden = false;
    },
    onHud: renderHud,
    onToast: toast,
  });
  $('win').hidden = true;
  levelInstance.start(fresh ? null : sv.cp);
  levelInstance.setControlled(save.profile.character || 'tangseng');
  if (sv.cp && !fresh) toast(`Tiếp tục từ điểm lưu: ${sv.cp.name}`);
  input.onSelect = (kind) => levelInstance?.setControlled(kind);
  input.onReset = () => {
    sv.cp = null;
    writeSave();
    enterLevel(true);
  };
}

function leaveLevel() {
  if (levelInstance) levelInstance.destroy();
  levelInstance = null;
  input.onSelect = null;
  input.onReset = null;
  showMap();
}

// HUD: cập nhật theo tiến độ (gọi ~5 lần/giây)
function renderHud(h) {
  $('hud-you').textContent = `Bạn là ${h.you}`;
  $('hud-goal').textContent = h.goal;
  $('hud-time').textContent = fmtTime(h.time);
  $('hud-stats').textContent = `Rơi sông: ${h.falls} lần${h.warn ? ' · ' + h.warn : ''}`;
  $('hud-cp').textContent = h.cp ? `Điểm lưu: ${h.cp}` : '';
  const steps = $('hud-steps');
  steps.innerHTML = '';
  for (const s of h.steps) {
    const li = document.createElement('li');
    li.textContent = s.label;
    if (s.done) li.classList.add('done');
    if (s.now) li.classList.add('now');
    steps.appendChild(li);
  }
  const team = $('hud-team');
  team.innerHTML = '';
  for (const m of h.team) {
    const chip = document.createElement('span');
    chip.textContent = `${CHAR_EMO[m.kind]} ${m.name}`;
    if (m.mine) chip.classList.add('mine');
    chip.addEventListener('click', () => levelInstance?.setControlled(m.kind));
    team.appendChild(chip);
  }
}

function setupGame() {
  $('btn-exit').addEventListener('click', leaveLevel);
  $('win-map').addEventListener('click', leaveLevel);
  $('win-replay').addEventListener('click', () => {
    levelSave(currentTrial.id).cp = null;
    writeSave();
    enterLevel(true);
  });
}

// ---------- Khởi động ----------
async function boot() {
  const [tr, ch] = await Promise.all([
    fetch('./data/trials.json').then((r) => r.json()),
    fetch('./data/characters.json').then((r) => r.json()),
  ]);
  trials = tr.trials;
  chars = ch;

  const touch = new URLSearchParams(location.search).get('touch') === '1' || matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('touch', touch);
  bindKeys();
  bindTouch();

  setupLogin();
  setupIntro();
  setupSelect();
  setupMap();
  setupBrief();
  setupGame();

  // Nếu đã có hồ sơ đầy đủ, vào thẳng bản đồ với nút tiếp tục
  if (!save.profile) show('s-login');
  else show('s-login');
  window.__tdk = { save: () => save, levelInstance: () => levelInstance };
}

boot().catch((err) => {
  console.error(err);
  toast('Không tải được dữ liệu game.');
});
