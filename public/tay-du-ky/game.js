// Kiếp nạn Lưu Sa hà (demo 3D). Không đánh nhau: năm thầy trò làm chung một việc
// là đưa Đường Tăng qua sông cát. Mỗi người có một việc riêng:
//   Ngộ Không kéo ván (giữ E ở bến xa)  →  Bát Giới đẩy đá chặn đầu ván
//   →  Sa Tăng giữ đầu ván bên kia  →  Đường Tăng đi qua (hoặc cưỡi Bạch Long Mã).
import * as THREE from 'three';

// ---------- Cấu hình thế giới ----------
const RIVER_X0 = -3;
const RIVER_X1 = 3;
const PLANK_HALF_W = 0.75;
const WORLD = { xMin: -9.2, xMax: 9.2, zMin: -6.5, zMax: 6.5 };
const ZONE = {
  hook: { x: 3.9, z: -1.8, r: 0.95 },
  hold: { x: 3.7, z: 1.3, r: 0.95 },
  anchorX0: -4.2,
  anchorX1: -3.6,
  anchorZ: 1.0,
  winX: 3.6,
};
const ROCK_R = 0.55;
const ACTOR_R = 0.4;
const PUSH_D = ROCK_R + ACTOR_R;
const HOOK_TIME = 1.6;
const SAND_SLOW = 0.45;
const TANG_WOBBLE_LIMIT = 1.6;
const WAYPOINTS_TANG = [[-3.4, -0.5], [-2.2, 0], [2.5, 0], [4.6, 0]];

const ORDER = ['tangseng', 'wukong', 'bajie', 'shaseng', 'bailongma'];
const NAMES = {
  tangseng: 'Đường Tăng',
  wukong: 'Ngộ Không',
  bajie: 'Bát Giới',
  shaseng: 'Sa Tăng',
  bailongma: 'Bạch Long Mã',
};
const START = {
  tangseng: [-5.2, -1.8],
  wukong: [-5.6, -3.4],
  bajie: [-8.0, 0.0],
  shaseng: [-5.6, 2.6],
  bailongma: [-4.2, -4.6],
};
const ROCK_START = [-7.0, 0.0];
const SPEED = { tangseng: 2.9, wukong: 3.3, bajie: 2.9, shaseng: 2.6, bailongma: 3.6 };
const KEYNUM = { Digit1: 'tangseng', Digit2: 'wukong', Digit3: 'bajie', Digit4: 'shaseng', Digit5: 'bailongma' };

// ---------- Renderer, cảnh, camera ----------
const host = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fe3ff);
scene.fog = new THREE.Fog(0x9fe3ff, 26, 48);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 12.5, 11);
camera.lookAt(0, 0, 0.8);

scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa66, 0.9));
const sun = new THREE.DirectionalLight(0xfff3d6, 1.1);
sun.position.set(-6, 14, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -14;
sun.shadow.camera.right = 14;
sun.shadow.camera.top = 10;
sun.shadow.camera.bottom = -10;
scene.add(sun);

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...extra });
}
function part(geo, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- Môi trường ----------
const sandColor = 0xe9c98a;
const grassColor = 0x7cd66b;
const land = (x) => {
  const m = part(new THREE.BoxGeometry(7.2, 1, 19), mat(grassColor), x, -0.5, 0);
  m.receiveShadow = true;
  return m;
};
scene.add(land(-5.6), land(6.6));
// Lòng sông cát và các gợn cát
scene.add(part(new THREE.BoxGeometry(6, 0.3, 19), mat(sandColor), 0, -0.45, 0));
for (let i = -7; i <= 7; i += 2.1) {
  const ripple = part(new THREE.BoxGeometry(5.6, 0.04, 0.12), mat(0xd9b06e), 0, -0.29, i);
  ripple.castShadow = false;
  scene.add(ripple);
}
// Bờ đá hai bên
for (let z = -7; z <= 7; z += 1.6) {
  scene.add(part(new THREE.SphereGeometry(0.4, 10, 8), mat(0xa9a6b0), -3.1, -0.1, z));
  scene.add(part(new THREE.SphereGeometry(0.4, 10, 8), mat(0xa9a6b0), 3.1, -0.1, z));
}
// Cây và mây trang trí
function tree(x, z, s = 1) {
  const g = new THREE.Group();
  g.add(part(new THREE.CylinderGeometry(0.16 * s, 0.22 * s, 1.2 * s, 8), mat(0x9b6b43), 0, 0.6 * s, 0));
  g.add(part(new THREE.ConeGeometry(0.9 * s, 1.6 * s, 10), mat(0x3fae5a), 0, 1.9 * s, 0));
  g.position.set(x, 0, z);
  return g;
}
[[-8.2, -5.2], [-7.4, 5.4], [7.6, -5.0], [8.3, 4.8], [6.2, -6.1], [-6.4, 6.1]].forEach(([x, z], i) => {
  scene.add(tree(x, z, 1 + (i % 3) * 0.15));
});
function cloud(x, y, z) {
  const g = new THREE.Group();
  const m = mat(0xffffff, { roughness: 1 });
  g.add(part(new THREE.SphereGeometry(0.9, 14, 12), m, 0, 0, 0));
  g.add(part(new THREE.SphereGeometry(0.7, 14, 12), m, 0.9, -0.1, 0.1));
  g.add(part(new THREE.SphereGeometry(0.65, 14, 12), m, -0.8, -0.15, -0.1));
  g.position.set(x, y, z);
  g.castShadow = false;
  return g;
}
scene.add(cloud(-6, 7.6, -5), cloud(4, 8.4, -6), cloud(8, 7.2, 3));

// Vòng đánh dấu các vùng
function ring(x, z, r, color) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(r - 0.1, r, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.02, z);
  scene.add(m);
  return m;
}
const ringHook = ring(ZONE.hook.x, ZONE.hook.z, ZONE.hook.r, 0xffe45c);
const ringHold = ring(ZONE.hold.x, ZONE.hold.z, ZONE.hold.r, 0xffe45c);
const ringAnchor = ring(-3.9, 0, 0.9, 0xffe45c);
ringAnchor.scale.set(1, 1, 1.3);

// Ván và đá
const plank = part(new THREE.BoxGeometry(6, 0.18, 1.5), mat(0xb9793f), -3, 0.1, 0);
scene.add(plank);
const rock = part(new THREE.DodecahedronGeometry(ROCK_R, 0), mat(0x8c8a96), ROCK_START[0], ROCK_R * 0.8, ROCK_START[1]);
scene.add(rock);

// ---------- Nhân vật ----------
const SKIN = 0xffd9b3;
const BLACK = 0x2a2050;

function eyes(g, y, z, sx = 0.13) {
  const geo = new THREE.SphereGeometry(0.06, 10, 8);
  const m = mat(BLACK);
  g.add(part(geo, m, -sx, y, z), part(geo, m, sx, y, z));
  const shine = mat(0xffffff);
  g.add(part(new THREE.SphereGeometry(0.02, 6, 6), shine, -sx + 0.02, y + 0.02, z + 0.05));
  g.add(part(new THREE.SphereGeometry(0.02, 6, 6), shine, sx + 0.02, y + 0.02, z + 0.05));
}
function body(g, color, scale = 1) {
  const b = part(new THREE.CylinderGeometry(0.34 * scale, 0.42 * scale, 0.9, 18), mat(color), 0, 0.55, 0);
  g.add(b);
  return b;
}
function head(g, color, y = 1.25, r = 0.36) {
  const h = part(new THREE.SphereGeometry(r, 20, 16), mat(color), 0, y, 0);
  g.add(h);
  return h;
}
function feet(g, color = 0x3b2a1a) {
  const geo = new THREE.SphereGeometry(0.13, 10, 8);
  g.add(part(geo, mat(color), -0.16, 0.07, 0.1), part(geo, mat(color), 0.16, 0.07, 0.1));
}

function buildTang() {
  const g = new THREE.Group();
  body(g, 0xf4a62a);
  head(g, SKIN);
  eyes(g, 1.27, 0.33);
  // Cà sa đỏ quấn cổ
  g.add(part(new THREE.TorusGeometry(0.3, 0.07, 8, 20), mat(0xd7263d), 0, 1.0, 0, 0));
  g.children[g.children.length - 1].rotation.x = Math.PI / 2;
  // Vầng hào quang nhỏ, vui mắt
  const halo = part(new THREE.TorusGeometry(0.3, 0.035, 8, 24), mat(0xffe45c, { emissive: 0xffe45c, emissiveIntensity: 0.6 }), 0, 1.85, 0);
  halo.rotation.x = Math.PI / 2;
  g.add(halo);
  feet(g);
  return g;
}

function buildWukong() {
  const g = new THREE.Group();
  body(g, 0xc97b3d);
  head(g, 0xe0a06a);
  eyes(g, 1.28, 0.33);
  g.add(part(new THREE.SphereGeometry(0.12, 10, 8), mat(0xe0a06a), -0.4, 1.3, 0));
  g.add(part(new THREE.SphereGeometry(0.12, 10, 8), mat(0xe0a06a), 0.4, 1.3, 0));
  // Mũ kim cô
  g.add(part(new THREE.CylinderGeometry(0.28, 0.3, 0.2, 14), mat(0xffc93c, { metalness: 0.6, roughness: 0.3 }), 0, 1.58, 0));
  // Gậy Như Ý đặt cạnh người
  g.add(part(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 10), mat(0x8b5a2b), 0.6, 1.2, -0.1));
  feet(g);
  return g;
}

function buildBajie() {
  const g = new THREE.Group();
  body(g, 0xf7a8c4, 1.12);
  head(g, 0xf7a8c4, 1.28, 0.4);
  eyes(g, 1.31, 0.36, 0.14);
  // Mõm heo
  const snout = part(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 14), mat(0xef86ab), 0, 1.22, 0.4);
  snout.rotation.x = Math.PI / 2;
  g.add(snout);
  // Tai to
  const earGeo = new THREE.ConeGeometry(0.16, 0.34, 10);
  g.add(part(earGeo, mat(0xef86ab), -0.3, 1.6, 0.05).rotateZ(0.5));
  g.add(part(earGeo, mat(0xef86ab), 0.3, 1.6, 0.05).rotateZ(-0.5));
  // Cái cào
  g.add(part(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8), mat(0x8b5a2b), 0.65, 1.0, 0.1).rotateZ(-0.25));
  feet(g, 0x5b3a29);
  return g;
}

function buildShaseng() {
  const g = new THREE.Group();
  body(g, 0x4aa3a0);
  head(g, 0xe7b98a);
  eyes(g, 1.27, 0.33);
  // Râu
  g.add(part(new THREE.ConeGeometry(0.16, 0.3, 10), mat(0x3d3340), 0, 0.98, 0.28).rotateX(Math.PI));
  // Gánh hành lý
  g.add(part(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 8), mat(0x8b5a2b), 0, 1.12, 0).rotateZ(Math.PI / 2));
  g.add(part(new THREE.BoxGeometry(0.34, 0.3, 0.34), mat(0xc9895a), -0.8, 0.9, 0));
  g.add(part(new THREE.BoxGeometry(0.34, 0.3, 0.34), mat(0xc9895a), 0.8, 0.9, 0));
  feet(g);
  return g;
}

function buildHorse() {
  const g = new THREE.Group();
  const white = mat(0xf5f5f5);
  const blue = mat(0x6ec6ff);
  g.add(part(new THREE.BoxGeometry(0.7, 0.55, 1.5), white, 0, 0.85, 0));
  g.add(part(new THREE.BoxGeometry(0.4, 0.6, 0.4), white, 0, 1.2, 0.7).rotateX(-0.4));
  g.add(part(new THREE.BoxGeometry(0.36, 0.4, 0.6), white, 0, 1.45, 1.1));
  for (const [x, z] of [[-0.25, -0.5], [0.25, -0.5], [-0.25, 0.5], [0.25, 0.5]]) {
    g.add(part(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 10), white, x, 0.3, z));
    g.add(part(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 10), mat(0x3b2a1a), x, 0.03, z));
  }
  g.add(part(new THREE.CylinderGeometry(0.05, 0.1, 0.6, 8), blue, 0, 0.95, -0.85).rotateX(0.7));
  for (const z of [0.55, 0.75, 0.95]) {
    g.add(part(new THREE.ConeGeometry(0.08, 0.22, 8), blue, 0, 1.6, z));
  }
  g.add(part(new THREE.ConeGeometry(0.08, 0.26, 8), mat(0xffe45c), -0.1, 1.72, 1.1));
  g.add(part(new THREE.ConeGeometry(0.08, 0.26, 8), mat(0xffe45c), 0.1, 1.72, 1.1));
  eyes(g, 1.5, 1.42, 0.12);
  return g;
}

const BUILDERS = {
  tangseng: buildTang,
  wukong: buildWukong,
  bajie: buildBajie,
  shaseng: buildShaseng,
  bailongma: buildHorse,
};

// ---------- Trạng thái ----------
let actors = {};
let S;

function makeState() {
  return {
    t: 0,
    hookProg: 0,
    hookDone: false,
    anchorDone: false,
    held: false,
    heldSeen: false,
    s3Done: false,
    wobble: 0,
    falls: 0,
    won: false,
    controlled: 'tangseng',
    lastToast: '',
  };
}

function resetWorld() {
  S = makeState();
  for (const kind of ORDER) {
    const a = actors[kind];
    const [x, z] = START[kind];
    Object.assign(a, { x, z, facing: 0, mounted: false, moving: false, bob: 0, holdE: false, wp: 0 });
  }
  rock.position.set(ROCK_START[0], ROCK_R * 0.8, ROCK_START[1]);
  document.getElementById('win').classList.remove('show');
  toast('Cùng nhau đưa Đường Tăng qua sông cát!');
}

function buildActors() {
  for (const kind of ORDER) {
    const group = BUILDERS[kind]();
    group.scale.setScalar(kind === 'bailongma' ? 1.1 : 1.25);
    scene.add(group);
    actors[kind] = { kind, group, x: 0, z: 0, speed: SPEED[kind], facing: 0, mounted: false, moving: false, bob: 0, holdE: false, wp: 0 };
  }
}

// ---------- Tiện ích hình học ----------
const inRiver = (x) => x > RIVER_X0 && x < RIVER_X1;
const onPlank = (x, z) => S.hookDone && S.anchorDone && x >= RIVER_X0 && x <= RIVER_X1 && Math.abs(z) <= PLANK_HALF_W;
const inZone = (a, zn) => Math.hypot(a.x - zn.x, a.z - zn.z) <= zn.r;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2400);
}

// ---------- Di chuyển ----------
function placeActor(a, nx, nz, dt, mul) {
  const dx = nx - a.x;
  const dz = nz - a.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) {
    a.moving = false;
    return;
  }
  const step = Math.min(d, a.speed * mul * dt);
  a.x = clamp(a.x + (dx / d) * step, WORLD.xMin, WORLD.xMax);
  a.z = clamp(a.z + (dz / d) * step, WORLD.zMin, WORLD.zMax);
  a.moving = true;
  a.facing = Math.atan2(dx, dz);
}

function speedMul(a) {
  if (a.kind === 'bailongma') return 1;
  if (a.kind === 'tangseng') return 1;
  return inRiver(a.x) ? SAND_SLOW : 1;
}

function moveDir(a, ix, iz, dt) {
  if (!ix && !iz) {
    a.moving = false;
    return;
  }
  const len = Math.hypot(ix, iz);
  placeActor(a, a.x + ix / len * 10, a.z + iz / len * 10, dt, speedMul(a));
}

function moveTo(a, p, dt) {
  placeActor(a, p[0], p[1], dt, speedMul(a));
}

// ---------- AI cho các nhân vật không do người chơi điều khiển ----------
function botAct(a, dt) {
  a.holdE = false;
  switch (a.kind) {
    case 'tangseng': {
      if (!(S.hookDone && S.anchorDone)) {
        moveTo(a, START.tangseng, dt);
        return;
      }
      // Đi lần lượt qua các điểm dẫn; chỉ chuyển điểm khi đã tới gần điểm hiện tại.
      while (a.wp < WAYPOINTS_TANG.length && Math.hypot(a.x - WAYPOINTS_TANG[a.wp][0], a.z - WAYPOINTS_TANG[a.wp][1]) < 0.25) {
        a.wp += 1;
      }
      if (a.wp < WAYPOINTS_TANG.length) moveTo(a, WAYPOINTS_TANG[a.wp], dt);
      else a.moving = false;
      return;
    }
    case 'wukong':
      moveTo(a, [ZONE.hook.x, ZONE.hook.z], dt);
      a.holdE = inZone(a, ZONE.hook);
      return;
    case 'bajie':
      if (!S.anchorDone) moveTo(a, [rock.position.x - 0.9, rock.position.z], dt);
      else moveTo(a, [-6.5, 2.5], dt);
      return;
    case 'shaseng':
      moveTo(a, [ZONE.hold.x, ZONE.hold.z], dt);
      return;
    case 'bailongma': {
      const t = actors.tangseng;
      if (t.mounted) {
        a.moving = false;
        return;
      }
      moveTo(a, [t.x - 1.1, t.z + 0.9], dt);
      return;
    }
  }
}

// ---------- Đầu vào người chơi ----------
const keys = {};
const pressed = new Set();

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (!e.repeat) pressed.add(e.code);
  if (KEYNUM[e.code]) setControlled(KEYNUM[e.code]);
  if (e.code === 'KeyR') resetWorld();
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
window.addEventListener('blur', () => {
  for (const k of Object.keys(keys)) keys[k] = false;
});

function setControlled(kind) {
  S.controlled = kind;
  for (const b of document.querySelectorAll('#who button')) {
    b.classList.toggle('on', b.dataset.kind === kind);
  }
}

function isHeld(kind) {
  return kind === S.controlled ? !!keys.KeyE : actors[kind].holdE;
}

function toggleMount() {
  const t = actors.tangseng;
  const h = actors.bailongma;
  if (t.mounted) {
    if (inRiver(h.x)) {
      toast('Không xuống giữa sông được!');
      return;
    }
    t.mounted = false;
    t.x = h.x - 0.9;
    t.z = h.z;
    toast('Đường Tăng xuống đất.');
    return;
  }
  if (Math.hypot(t.x - h.x, t.z - h.z) <= 1.8) {
    t.mounted = true;
    toast('Đường Tăng lên lưng Bạch Long Mã!');
  } else {
    toast('Đến gần Bạch Long Mã rồi bấm E để cưỡi.');
  }
}

// ---------- Cập nhật ----------
function fall(msg) {
  S.falls += 1;
  const t = actors.tangseng;
  t.mounted = false;
  [t.x, t.z] = START.tangseng;
  S.wobble = 0;
  toast(msg + ' Thử lại nhé.');
}

function update(dt) {
  if (!S.won) S.t += dt;

  // Người chơi điều khiển: Đường Tăng đang cưỡi thì điều khiển luôn Bạch Long Mã.
  const driveKind = S.controlled === 'tangseng' && actors.tangseng.mounted ? 'bailongma' : S.controlled;
  let ix = 0;
  let iz = 0;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (keys.KeyW || keys.ArrowUp) iz -= 1;
  if (keys.KeyS || keys.ArrowDown) iz += 1;

  if (pressed.has('KeyE')) {
    if (S.controlled === 'tangseng' || S.controlled === 'bailongma') toggleMount();
  }

  for (const kind of ORDER) {
    const a = actors[kind];
    if (kind === 'tangseng' && a.mounted) {
      a.moving = false;
      continue;
    }
    if (kind === driveKind) {
      a.holdE = !!keys.KeyE;
      moveDir(a, ix, iz, dt);
    } else {
      botAct(a, dt);
    }
  }
  // Bạch Long Mã đưa Đường Tăng đi theo
  const t = actors.tangseng;
  const h = actors.bailongma;
  if (t.mounted) {
    t.x = h.x;
    t.z = h.z;
    t.moving = h.moving;
    t.facing = h.facing;
  }

  // Ngộ Không giữ E ở bến xa để kéo ván
  for (const kind of ['wukong']) {
    const a = actors[kind];
    if (a.holdE && inZone(a, ZONE.hook) && !S.hookDone) {
      S.hookProg = clamp(S.hookProg + dt / HOOK_TIME, 0, 1);
      if (S.hookProg >= 1) S.hookDone = true;
    }
  }

  // Bát Giới (và mọi nhân vật) đẩy đá về phía bờ gần
  for (const kind of ORDER) {
    const a = actors[kind];
    if (kind === 'tangseng' && a.mounted) continue;
    const dx = rock.position.x - a.x;
    const dz = rock.position.z - a.z;
    const d = Math.hypot(dx, dz);
    if (d < PUSH_D && d > 1e-6) {
      const k = PUSH_D / d;
      rock.position.x = clamp(a.x + dx * k, -8.5, -3.6);
      rock.position.z = clamp(a.z + dz * k, -2.5, 2.5);
    }
  }
  const rx = rock.position.x;
  const rz = rock.position.z;
  if (!S.anchorDone && rx >= ZONE.anchorX0 && rx <= ZONE.anchorX1 && Math.abs(rz) <= ZONE.anchorZ) {
    S.anchorDone = true;
  }

  // Sa Tăng giữ đầu ván bên xa
  S.held = ORDER.some((kind) => kind === 'shaseng' && inZone(actors[kind], ZONE.hold));
  if (S.held && S.hookDone && S.anchorDone) S.s3Done = true;

  // Luật rơi xuống sông và ván lật
  if (!t.mounted && inRiver(t.x) && !onPlank(t.x, t.z)) {
    fall('Đường Tăng rơi xuống sông cát!');
  } else if (!t.mounted && onPlank(t.x, t.z) && !S.held && !S.won) {
    S.wobble += dt;
    if (S.wobble > TANG_WOBBLE_LIMIT) fall('Ván lật vì không ai giữ đầu ván!');
  } else {
    S.wobble = Math.max(0, S.wobble - dt * 0.5);
  }

  // Về bờ xa
  if (!S.won && t.x >= ZONE.winX) {
    S.won = true;
    showWin();
  }

  pressed.clear();
}

function showWin() {
  const mins = Math.floor(S.t / 60);
  const secs = Math.floor(S.t % 60).toString().padStart(2, '0');
  document.getElementById('win-text').textContent =
    `Thời gian ${mins}:${secs}. Số lần rơi xuống sông: ${S.falls}.`;
  document.getElementById('win').classList.add('show');
}

// ---------- Vẽ ----------
function render(dt) {
  ringHook.material.color.setHex(S.hookDone ? 0x4cd964 : 0xffe45c);
  ringHold.material.color.setHex(S.held ? 0x4cd964 : 0xffe45c);
  ringAnchor.material.color.setHex(S.anchorDone ? 0x4cd964 : 0xffe45c);

  // Ván duỗi ra từ bờ gần theo tiến độ kéo
  const p = Math.max(0.02, S.hookProg);
  plank.scale.x = p;
  plank.position.x = RIVER_X0 + (6 * p) / 2;

  // Đá: lăn nhẹ khi di chuyển
  rock.rotation.z = -(rock.position.x - ROCK_START[0]) / ROCK_R * 0.5;

  for (const kind of ORDER) {
    const a = actors[kind];
    let y = inRiver(a.x) ? -0.25 : 0;
    if (onPlank(a.x, a.z)) y = 0.2;
    if (kind === 'tangseng' && a.mounted) {
      const h = actors.bailongma;
      const hy = inRiver(h.x) ? -0.25 : 0;
      a.group.position.set(h.x, hy + 1.2, h.z);
      a.group.rotation.y = h.facing;
      continue;
    }
    if (a.moving) a.bob += dt * 10;
    const bounce = a.moving ? Math.abs(Math.sin(a.bob)) * 0.06 : 0;
    a.group.position.set(a.x, y + bounce, a.z);
    if (a.moving) a.group.rotation.y = a.facing;
  }

  // Thanh trạng thái
  const steps = [
    ['s1', S.hookDone],
    ['s2', S.anchorDone],
    ['s3', S.s3Done],
    ['s4', S.won],
  ];
  const firstOpen = steps.findIndex(([, done]) => !done);
  steps.forEach(([id, done], i) => {
    const el = document.getElementById(id);
    el.classList.toggle('done', done);
    el.classList.toggle('now', !done && i === firstOpen);
  });
  const warn = S.wobble > 0 ? ' · Ván đang lắc!' : '';
  document.getElementById('stats').textContent =
    `Thời gian: ${S.t.toFixed(0)}s · Rơi sông: ${S.falls} lần${warn}`;

  renderer.render(scene, camera);
}

// ---------- Khởi tạo ----------
function buildControls() {
  const who = document.getElementById('who');
  for (const kind of ORDER) {
    const btn = document.createElement('button');
    btn.dataset.kind = kind;
    btn.textContent = NAMES[kind];
    btn.addEventListener('click', () => setControlled(kind));
    who.appendChild(btn);
  }
  document.getElementById('win-again').addEventListener('click', resetWorld);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

buildActors();
buildControls();
resetWorld();
setControlled('tangseng');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Dùng cho kiểm thử tự động
window.__tdk = {
  get state() {
    return {
      t: S.t,
      hookDone: S.hookDone,
      anchorDone: S.anchorDone,
      held: S.held,
      s3Done: S.s3Done,
      won: S.won,
      falls: S.falls,
      controlled: S.controlled,
      tang: { x: actors.tangseng.x, z: actors.tangseng.z, mounted: actors.tangseng.mounted },
      rock: { x: rock.position.x, z: rock.position.z },
    };
  },
  setControlled,
  resetWorld,
};
