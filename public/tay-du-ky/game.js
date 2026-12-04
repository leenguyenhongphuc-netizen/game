// Engine kiếp nạn Lưu Sa hà. Năm thầy trò làm chung một việc: đưa Đường Tăng qua sông cát.
//   1. Ngộ Không kéo ván (giữ nút LÀM VIỆC ở bến xa)        → checkpoint "Ván đã kéo qua sông"
//   2. Bát Giới đẩy đá chặn đầu ván bên này                  → checkpoint "Đá đã chặn đầu ván"
//   3. Sa Tăng đứng giữ đầu ván bên kia                      → checkpoint "Sẵn sàng qua ván"
//   4. Đường Tăng đi qua ván (hoặc cưỡi Bạch Long Mã)
// Rơi xuống sông thì quay về checkpoint gần nhất. Checkpoint được báo ra ngoài để lưu.
import * as THREE from 'three';
import { input, moveAxes, takeAction } from './input.js';

// ---------- Cấu hình ----------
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
const WOBBLE_LIMIT = 1.6;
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
const CP_APPROACH = [-4.6, -1.2];
const SPEED = { tangseng: 2.9, wukong: 3.3, bajie: 2.9, shaseng: 2.6, bailongma: 3.6 };
const WAYPOINTS_TANG = [[-3.4, -0.5], [-2.2, 0], [2.5, 0], [4.6, 0]];
const CP_NAMES = {
  1: 'Ván đã kéo qua sông',
  2: 'Đá đã chặn đầu ván',
  3: 'Sẵn sàng qua ván',
};

// ---------- Hình học tiện ích ----------
const inRiver = (x) => x > RIVER_X0 && x < RIVER_X1;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const inZone = (a, zn) => Math.hypot(a.x - zn.x, a.z - zn.z) <= zn.r;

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

// ---------- Tạo màn chơi ----------
// characters: { [kind]: { root, setMoving(moving, pace), update(dt) } } đã nạp sẵn.
// checkpoint: điểm lưu để tiếp tục (hoặc null để bắt đầu từ đầu).
export function createLevel({ container, characters, onCheckpoint, onWin, onHud, onToast }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fe3ff);
  scene.fog = new THREE.Fog(0x9fe3ff, 26, 50);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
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

  // Môi trường
  const land = (x) => part(new THREE.BoxGeometry(7.2, 1, 19), mat(0x7cd66b), x, -0.5, 0);
  scene.add(land(-5.6), land(6.6));
  scene.add(part(new THREE.BoxGeometry(6, 0.3, 19), mat(0xe9c98a), 0, -0.45, 0));
  for (let i = -7; i <= 7; i += 2.1) {
    scene.add(part(new THREE.BoxGeometry(5.6, 0.04, 0.12), mat(0xd9b06e), 0, -0.29, i));
  }
  for (let z = -7; z <= 7; z += 1.6) {
    scene.add(part(new THREE.SphereGeometry(0.4, 10, 8), mat(0xa9a6b0), -3.1, -0.1, z));
    scene.add(part(new THREE.SphereGeometry(0.4, 10, 8), mat(0xa9a6b0), 3.1, -0.1, z));
  }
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

  // Vùng đánh dấu
  function ring(x, z, r) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.1, r, 40),
      new THREE.MeshBasicMaterial({ color: 0xffe45c, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.02, z);
    scene.add(m);
    return m;
  }
  const ringHook = ring(ZONE.hook.x, ZONE.hook.z, ZONE.hook.r);
  const ringHold = ring(ZONE.hold.x, ZONE.hold.z, ZONE.hold.r);
  const ringAnchor = ring(-3.9, 0, 0.9);
  ringAnchor.scale.set(1, 1, 1.3);

  const plank = part(new THREE.BoxGeometry(6, 0.18, 1.5), mat(0xb9793f), -3, 0.1, 0);
  scene.add(plank);
  const rock = part(new THREE.DodecahedronGeometry(ROCK_R, 0), mat(0x8c8a96), ROCK_START[0], ROCK_R * 0.8, ROCK_START[1]);
  scene.add(rock);

  // Nhân vật
  const actors = {};
  for (const kind of ORDER) {
    const ch = characters[kind];
    scene.add(ch.root);
    actors[kind] = {
      kind,
      ch,
      root: ch.root,
      x: START[kind][0],
      z: START[kind][1],
      speed: SPEED[kind],
      facing: 0,
      mounted: false,
      moving: false,
      holdE: false,
      wp: 0,
    };
  }

  // Trạng thái
  let S = null;
  let controlled = 'tangseng';
  let running = false;
  let raf = 0;
  let last = 0;
  let hudAcc = 0;

  function makeState() {
    return {
      t: 0,
      hookProg: 0,
      hookDone: false,
      anchorDone: false,
      s3Done: false,
      held: false,
      wobble: 0,
      falls: 0,
      won: false,
      cpLevel: 0,
      cp: null,
    };
  }

  function snapshot(level) {
    return {
      level,
      name: CP_NAMES[level],
      state: {
        hookProg: S.hookProg,
        hookDone: S.hookDone,
        anchorDone: S.anchorDone,
        rock: { x: rock.position.x, z: rock.position.z },
        tang: level >= 3 ? CP_APPROACH : START.tangseng,
      },
    };
  }

  function placeAt(kind, x, z) {
    const a = actors[kind];
    a.x = x;
    a.z = z;
    a.wp = 0;
    a.mounted = false;
    a.moving = false;
  }

  function applyCheckpoint(cp) {
    const st = cp.state;
    S.hookProg = st.hookProg;
    S.hookDone = st.hookDone;
    S.anchorDone = st.anchorDone;
    S.cpLevel = cp.level;
    S.s3Done = cp.level >= 3;
    S.cp = cp;
    rock.position.set(st.rock.x, ROCK_R * 0.8, st.rock.z);
    placeAt('tangseng', st.tang[0], st.tang[1]);
    for (const kind of ORDER) {
      if (kind !== 'tangseng') placeAt(kind, START[kind][0], START[kind][1]);
    }
    S.wobble = 0;
  }

  function resetWorld(cp) {
    S = makeState();
    rock.position.set(ROCK_START[0], ROCK_R * 0.8, ROCK_START[1]);
    for (const kind of ORDER) placeAt(kind, START[kind][0], START[kind][1]);
    if (cp && cp.state) applyCheckpoint(cp);
  }

  function saveCheckpoint(level) {
    const cp = snapshot(level);
    S.cp = cp;
    S.cpLevel = level;
    onCheckpoint(cp);
    onToast(`Đã lưu: ${CP_NAMES[level]}`);
  }

  function fall(msg) {
    S.falls += 1;
    if (S.cp) applyCheckpoint(S.cp);
    else placeAt('tangseng', START.tangseng[0], START.tangseng[1]);
    onToast(`${msg} Quay về điểm lưu gần nhất.`);
  }

  function toggleRide() {
    const t = actors.tangseng;
    const h = actors.bailongma;
    if (controlled !== 'tangseng' && controlled !== 'bailongma') {
      onToast('Chỉ Đường Tăng hoặc Bạch Long Mã mới cưỡi được.');
      return;
    }
    if (t.mounted) {
      if (inRiver(h.x)) {
        onToast('Không xuống giữa sông được!');
        return;
      }
      t.mounted = false;
      t.x = h.x - 0.9;
      t.z = h.z;
      onToast('Đường Tăng xuống đất.');
      return;
    }
    if (Math.hypot(t.x - h.x, t.z - h.z) <= 1.8) {
      t.mounted = true;
      onToast('Đường Tăng lên lưng Bạch Long Mã!');
    } else {
      onToast('Đến gần Bạch Long Mã rồi bấm CƯỠI.');
    }
  }

  // Di chuyển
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
  const speedMul = (a) => (a.kind === 'bailongma' || a.kind === 'tangseng' || !inRiver(a.x) ? 1 : SAND_SLOW);

  function moveDir(a, ix, iz, dt) {
    if (Math.hypot(ix, iz) < 0.01) {
      a.moving = false;
      return;
    }
    placeActor(a, a.x + ix * 10, a.z + iz * 10, dt, speedMul(a));
  }
  const moveTo = (a, p, dt) => placeActor(a, p[0], p[1], dt, speedMul(a));

  // AI cho các nhân vật không do người chơi điều khiển
  function botAct(a, dt) {
    a.holdE = false;
    switch (a.kind) {
      case 'tangseng': {
        if (!(S.hookDone && S.anchorDone)) {
          moveTo(a, START.tangseng, dt);
          return;
        }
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
      }
    }
  }

  // Mục tiêu của từng nhân vật theo tiến độ
  function objectiveFor(kind) {
    switch (kind) {
      case 'wukong':
        return !S.hookDone
          ? 'Ra bến xa (vòng vàng bên phải) và giữ nút LÀM VIỆC để kéo ván qua sông.'
          : 'Ván đã kéo xong. Hỗ trợ các bạn khác.';
      case 'bajie':
        return !S.anchorDone
          ? 'Đứng sau tảng đá (phía bên trái) và đẩy đá về phía đầu ván.'
          : 'Đá đã chặn xong. Đứng nghỉ hoặc hỗ trợ.';
      case 'shaseng':
        return !S.held
          ? 'Đứng vào vòng bên bờ xa để giữ đầu ván. Ván không được giữ sẽ lật.'
          : 'Đang giữ ván. Đừng rời vòng cho đến khi Đường Tăng qua sông.';
      case 'tangseng':
        if (!(S.hookDone && S.anchorDone)) return 'Đợi Ngộ Không kéo ván và Bát Giới chặn đá. Đừng xuống sông!';
        return 'Đi lên ván và qua sông. Đi gần Bạch Long Mã rồi bấm CƯỠI để đi tắt.';
      case 'bailongma':
        return 'Đi gần Đường Tăng rồi bấm CƯỠI để chở sư phụ qua sông.';
    }
    return '';
  }

  function stepsList() {
    const steps = [
      ['Ngộ Không kéo ván', S.hookDone],
      ['Bát Giới chặn đá đầu ván', S.anchorDone],
      ['Sa Tăng giữ đầu ván', S.s3Done],
      ['Đường Tăng qua sông', S.won],
    ];
    const firstOpen = steps.findIndex(([, done]) => !done);
    return steps.map(([label, done], i) => ({ label, done, now: !done && i === firstOpen }));
  }

  function emitHud() {
    onHud({
      controlled,
      you: NAMES[controlled],
      goal: objectiveFor(controlled),
      steps: stepsList(),
      team: ORDER.map((kind) => ({ kind, name: NAMES[kind], mine: kind === controlled })),
      time: S.t,
      falls: S.falls,
      warn: S.wobble > 0 ? 'Ván đang lắc!' : '',
      cp: S.cp ? S.cp.name : null,
    });
  }

  function update(dt) {
    if (S.won) return;
    S.t += dt;

    // Đổi nhân vật và cưỡi
    if (takeAction('switch')) {
      const i = ORDER.indexOf(controlled);
      controlled = ORDER[(i + 1) % ORDER.length];
    }
    if (takeAction('ride')) toggleRide();

    const t = actors.tangseng;
    const h = actors.bailongma;
    const driveKind = controlled === 'tangseng' && t.mounted ? 'bailongma' : controlled;
    const axes = moveAxes();

    for (const kind of ORDER) {
      const a = actors[kind];
      if (kind === 'tangseng' && a.mounted) {
        a.moving = false;
        continue;
      }
      if (kind === driveKind) {
        a.holdE = input.work;
        moveDir(a, axes.x, axes.z, dt);
      } else {
        botAct(a, dt);
      }
    }
    if (t.mounted) {
      t.x = h.x;
      t.z = h.z;
      t.moving = h.moving;
      t.facing = h.facing;
    }

    // Kéo ván
    const hk = actors.wukong;
    if (hk.holdE && inZone(hk, ZONE.hook) && !S.hookDone) {
      S.hookProg = clamp(S.hookProg + dt / HOOK_TIME, 0, 1);
      if (S.hookProg >= 1) S.hookDone = true;
    }

    // Đẩy đá (mọi nhân vật đều đẩy được)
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

    // Giữ ván
    S.held = inZone(actors.shaseng, ZONE.hold);
    if (S.held && S.hookDone && S.anchorDone) S.s3Done = true;

    // Checkpoint
    if (S.hookDone && S.cpLevel < 1) saveCheckpoint(1);
    if (S.anchorDone && S.cpLevel < 2) saveCheckpoint(2);
    if (S.hookDone && S.anchorDone && S.held && S.cpLevel < 3 && !t.mounted && !inRiver(t.x)) {
      saveCheckpoint(3);
    }

    // Luật rơi và ván lật
    const onPlank = S.hookDone && S.anchorDone && inRiver(t.x) && Math.abs(t.z) <= PLANK_HALF_W;
    if (!t.mounted && inRiver(t.x) && !onPlank) {
      fall('Đường Tăng rơi xuống sông cát!');
    } else if (!t.mounted && onPlank && !S.held) {
      S.wobble += dt;
      if (S.wobble > WOBBLE_LIMIT) fall('Ván lật vì không ai giữ đầu ván!');
    } else {
      S.wobble = Math.max(0, S.wobble - dt * 0.5);
    }

    if (t.x >= ZONE.winX) {
      S.won = true;
      onWin({ time: S.t, falls: S.falls });
    }
  }

  function render(dt) {
    const pulse = 0.55 + 0.35 * Math.sin(S.t * 4);
    ringHook.material.color.setHex(S.hookDone ? 0x4cd964 : 0xffe45c);
    ringHold.material.color.setHex(S.held ? 0x4cd964 : 0xffe45c);
    ringAnchor.material.color.setHex(S.anchorDone ? 0x4cd964 : 0xffe45c);
    ringHook.material.opacity = controlled === 'wukong' ? pulse : 0.7;
    ringHold.material.opacity = controlled === 'shaseng' ? pulse : 0.7;
    ringAnchor.material.opacity = controlled === 'bajie' ? pulse : 0.7;

    const p = Math.max(0.02, S.hookProg);
    plank.scale.x = p;
    plank.position.x = RIVER_X0 + (6 * p) / 2;
    rock.rotation.z = (-(rock.position.x - ROCK_START[0]) / ROCK_R) * 0.5;

    for (const kind of ORDER) {
      const a = actors[kind];
      if (kind === 'tangseng' && a.mounted) {
        const hh = actors.bailongma;
        const hy = inRiver(hh.x) ? -0.25 : 0;
        a.root.position.set(hh.x, hy + 0.95, hh.z);
        a.root.rotation.y = hh.facing;
      } else {
        const onPlank = S.hookDone && S.anchorDone && inRiver(a.x) && Math.abs(a.z) <= PLANK_HALF_W;
        let y = inRiver(a.x) ? -0.25 : 0;
        if (onPlank) y = 0.2;
        a.root.position.set(a.x, y, a.z);
        if (a.moving) a.root.rotation.y = a.facing;
      }
      a.ch.setMoving(a.moving, a.speed / 2.9);
      a.ch.update(dt);
    }
    renderer.render(scene, camera);
  }

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = w + 'px';
    renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 60 : 42;
    camera.updateProjectionMatrix();
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    update(dt);
    render(dt);
    hudAcc += dt;
    if (hudAcc > 0.2) {
      hudAcc = 0;
      emitHud();
    }
    raf = requestAnimationFrame(frame);
  }

  return {
    // cp: điểm lưu để tiếp tục (null = từ đầu)
    start(cp = null) {
      resetWorld(cp);
      controlled = 'tangseng';
      running = true;
      window.addEventListener('resize', resize);
      resize();
      last = performance.now();
      emitHud();
      raf = requestAnimationFrame(frame);
    },
    setControlled(kind) {
      if (ORDER.includes(kind)) controlled = kind;
    },
    get controlled() {
      return controlled;
    },
    get state() {
      return S;
    },
    destroy() {
      running = false;
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(raf);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
