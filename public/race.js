// Màn đua 3D: dựng cảnh bằng Three.js, chạy vật lý cục bộ và gửi vị trí lên server.

import * as THREE from '/vendor/three/three.module.js';
import { CHAPTERS } from '../shared/chapters.js';
import { buildLayout, centerX, ROAD_HALF, TRACK_STEP } from './track.js';
import { createPlayer, stepPlayer, hammerU } from './physics.js';

const THEMES = {
  pool: { sky: 0x9fe3ff, water: 0x3fb8ff, ground: 0xffd7a1, rail: 0xff7a59, deco: 0x2ea043 },
  jungle: { sky: 0x8fe0b0, water: 0x1fa6a0, ground: 0xc9a46b, rail: 0xffb545, deco: 0x1f7a3a },
  peak: { sky: 0x3b2f7a, water: 0x5a5cff, ground: 0x8b7bb8, rail: 0xff8fd0, deco: 0x6b4f9e },
};

const SEND_INTERVAL_MS = 100;
const REMOTE_LERP = 0.25;

// Tạo một dải mặt phẳng dọc theo đường đua, từ leftFn(d) đến rightFn(d).
function makeStrip(length, leftFn, rightFn, y, material) {
  const n = Math.ceil(length / TRACK_STEP);
  const pos = [];
  for (let i = 0; i <= n; i++) {
    const d = Math.min(i * TRACK_STEP, length);
    pos.push(leftFn(d), y, d, rightFn(d), y, d);
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const e = a + 3;
    idx.push(a, c, b, b, c, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

function makeLabel(text, color = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(4, 8, 248, 48, 18);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sprite.scale.set(4.2, 1.05, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export class Race {
  // opts: { chapterIndex, selfId, goAt (ms, theo Date.now), send(state), notify(text), onFinish() }
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;
    this.chapterIndex = opts.chapterIndex;
    this.selfId = opts.selfId;
    this.goAt = opts.goAt;
    this.chapter = CHAPTERS[this.chapterIndex];
    this.layout = buildLayout(this.chapter);
    this.length = this.layout.length;
    this.theme = THEMES[this.chapter.theme] ?? THEMES.pool;
    this.player = createPlayer();
    this.input = { left: false, right: false };
    this.remotes = new Map();
    this.progressMarks = new Map();
    this.hammers = [];
    this.disposed = false;
    this.finishedNotified = false;
    this.lastSend = 0;
    this.lastFrame = performance.now();
    this.lastHud = 0;
    this.shake = 0;
    this.sentFinal = false;
    this.hintShown = false;

    this.hud = {
      time: document.getElementById('hud-time'),
      speed: document.getElementById('hud-speed'),
      chapter: document.getElementById('hud-chapter'),
      progress: document.getElementById('hud-progress'),
      countdown: document.getElementById('countdown'),
      flash: document.getElementById('hit-flash'),
    };
    if (this.hud.chapter) this.hud.chapter.textContent = `Chương ${this.chapter.id}: ${this.chapter.name}`;

    this.initRenderer();
    this.buildScene();
    this.bindInput();
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---- Khởi tạo -------------------------------------------------------------

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.resize();
    this.root.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.theme.sky);
    this.scene.fog = new THREE.Fog(this.theme.sky, 70, 280);
    this.camera = new THREE.PerspectiveCamera(65, this.aspect(), 0.1, 600);
    this.resize();
    this.scene.add(new THREE.HemisphereLight(this.theme.sky, 0x445566, 1.0));
    const sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(20, 60, -30);
    this.scene.add(sun);
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
  }

  aspect() {
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    return w / Math.max(1, h);
  }

  resize() {
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
    }
    const canvas = this.renderer.domElement;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }

  buildScene() {
    const { layout, theme, length } = this;
    const L = this.length;
    const cx = centerX;

    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ color: theme.water, roughness: 0.4 }),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -1.2, length / 2);
    this.scene.add(sea);

    const ground = makeStrip(
      length,
      (d) => cx(d) - 40,
      (d) => cx(d) + 40,
      -0.4,
      new THREE.MeshStandardMaterial({ color: theme.ground, roughness: 0.9 }),
    );
    this.scene.add(ground);

    const water = makeStrip(
      length,
      (d) => cx(d) - ROAD_HALF,
      (d) => cx(d) + ROAD_HALF,
      0,
      new THREE.MeshStandardMaterial({ color: theme.water, roughness: 0.2, metalness: 0.05, side: THREE.DoubleSide }),
    );
    this.scene.add(water);

    const railMat = new THREE.MeshStandardMaterial({ color: theme.rail, roughness: 0.5 });
    this.scene.add(
      makeStrip(length, (d) => cx(d) - ROAD_HALF - 1.1, (d) => cx(d) - ROAD_HALF, 0.9, railMat),
      makeStrip(length, (d) => cx(d) + ROAD_HALF, (d) => cx(d) + ROAD_HALF + 1.1, 0.9, railMat),
    );

    const rockGeo = new THREE.DodecahedronGeometry(1.2, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9, flatShading: true });
    const palmTrunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 6, 8);
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b });
    const frondGeo = new THREE.ConeGeometry(2.4, 1.2, 6);
    const frondMat = new THREE.MeshStandardMaterial({ color: theme.deco });
    for (const dec of layout.decor) {
      if (dec.kind === 'rock') {
        const m = new THREE.Mesh(rockGeo, rockMat);
        m.position.set(cx(dec.d) + dec.u, 0.6, dec.d);
        m.scale.setScalar(dec.scale * 1.6);
        this.scene.add(m);
      } else {
        const trunk = new THREE.Mesh(palmTrunkGeo, palmTrunkMat);
        trunk.position.set(cx(dec.d) + dec.u, 2.5 * dec.scale, dec.d);
        trunk.scale.setScalar(dec.scale);
        const frond = new THREE.Mesh(frondGeo, frondMat);
        frond.position.set(cx(dec.d) + dec.u, 6 * dec.scale, dec.d);
        frond.scale.setScalar(dec.scale);
        this.scene.add(trunk, frond);
      }
    }

    const slimeGeo = new THREE.CylinderGeometry(2, 2, 0.16, 20);
    const slimeMat = new THREE.MeshStandardMaterial({ color: 0x7cff3b, emissive: 0x1d6b0e, roughness: 0.3 });
    const cpMat = new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0x6b5200 });
    const postGeo = new THREE.CylinderGeometry(0.25, 0.25, 6, 8);
    const hammerGeo = new THREE.CylinderGeometry(0.55, 0.55, ROAD_HALF * 2, 12);
    const hammerMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 });

    for (const o of layout.obstacles) {
      if (o.type === 'rock') {
        const m = new THREE.Mesh(rockGeo, rockMat);
        m.position.set(cx(o.d) + o.u, 1.0, o.d);
        m.rotation.set(o.d, o.u, 0);
        m.scale.setScalar(1.1);
        this.scene.add(m);
      } else if (o.type === 'slime') {
        const m = new THREE.Mesh(slimeGeo, slimeMat);
        m.position.set(cx(o.d) + o.u, 0.1, o.d);
        this.scene.add(m);
      } else if (o.type === 'hammer') {
        const log = new THREE.Mesh(hammerGeo, hammerMat);
        log.rotation.z = Math.PI / 2;
        log.position.set(cx(o.d), 1.8, o.d);
        this.scene.add(log);
        // Cột hai bên để nhìn ra điểm xoay.
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(postGeo, hammerMat);
          post.position.set(cx(o.d) + side * (ROAD_HALF + 0.2), 2.4, o.d);
          this.scene.add(post);
        }
        this.hammers.push({ o, mesh: log });
      }
    }

    for (const cp of layout.checkpoints) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, cpMat);
        post.position.set(cx(cp.d) + side * ROAD_HALF, 3, cp.d);
        this.scene.add(post);
      }
      const label = makeLabel(`CHECKPOINT ${cp.index}`, '#ffe066');
      label.position.set(cx(cp.d), 7, cp.d);
      this.scene.add(label);
    }

    const finishMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const finishLine = makeStrip(
      6,
      (d) => cx(length) - ROAD_HALF,
      (d) => cx(length) + ROAD_HALF,
      0.05,
      finishMat,
    );
    finishLine.position.z = length - 3;
    this.scene.add(finishLine);
    const finishLabel = makeLabel('VỀ ĐÍCH', '#ffffff');
    finishLabel.position.set(cx(length), 7, length);
    this.scene.add(finishLabel);

    this.selfMesh = this.makeRacer(0x3ddc84, '');
    this.scene.add(this.selfMesh.group);
  }

  makeRacer(color, name) {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.35, 10, 24),
      new THREE.MeshStandardMaterial({ color, roughness: 0.4 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.35;
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xffe0bd }),
    );
    body.position.y = 1.2;
    const shirt = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.34, 0.5, 4, 10),
      new THREE.MeshStandardMaterial({ color }),
    );
    shirt.position.y = 0.75;
    group.add(ring, shirt, body);
    let label = null;
    if (name) {
      label = makeLabel(name);
      label.position.y = 3.2;
      group.add(label);
    }
    return { group, label, name };
  }

  bindInput() {
    this.onKeyDown = (e) => this.setKey(e, true);
    this.onKeyUp = (e) => this.setKey(e, false);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.touchHandlers = [];
    for (const [id, dir] of [['btn-left', 'left'], ['btn-right', 'right']]) {
      const el = document.getElementById(id);
      if (!el) continue;
      const down = (e) => {
        e.preventDefault();
        this.input[dir] = true;
      };
      const up = () => {
        this.input[dir] = false;
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointerleave', up);
      el.addEventListener('pointercancel', up);
      this.touchHandlers.push([el, down, up]);
    }
  }

  setKey(e, down) {
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'KeyA') this.input.left = down;
    else if (k === 'ArrowRight' || k === 'KeyD') this.input.right = down;
    else return;
    e.preventDefault();
  }

  // ---- Dữ liệu từ server -----------------------------------------------------

  setPlayers(list) {
    const seen = new Set();
    for (const p of list) {
      seen.add(p.id);
      if (p.id === this.selfId) {
        this.updateProgressMark(p);
        continue;
      }
      let r = this.remotes.get(p.id);
      if (!r) {
        const racer = this.makeRacer(this.colorHex(p.color), p.name);
        this.scene.add(racer.group);
        r = { racer, d: p.d, u: p.u, target: p };
        this.remotes.set(p.id, r);
      }
      r.target = p;
      this.updateProgressMark(p);
    }
    for (const [id, r] of this.remotes) {
      if (!seen.has(id)) {
        this.scene.remove(r.racer.group);
        this.remotes.delete(id);
        this.removeProgressMark(id);
      }
    }
  }

  colorHex(index) {
    const palette = [0xff5d73, 0xffb545, 0x5ee06b, 0x4cc9f0, 0xb388ff, 0xff8fd0];
    return palette[index % palette.length];
  }

  updateProgressMark(p) {
    if (!this.hud.progress) return;
    let el = this.progressMarks.get(p.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'progress-mark' + (p.id === this.selfId ? ' self' : '');
      el.style.background = ['#ff5d73', '#ffb545', '#5ee06b', '#4cc9f0', '#b388ff', '#ff8fd0'][p.color % 6];
      el.title = p.name;
      this.hud.progress.appendChild(el);
      this.progressMarks.set(p.id, el);
    }
    const ratio = Math.min(1, Math.max(0, (p.id === this.selfId ? this.player.d : p.d) / this.length));
    el.style.left = `${ratio * 100}%`;
  }

  removeProgressMark(id) {
    const el = this.progressMarks.get(id);
    if (el) el.remove();
    this.progressMarks.delete(id);
  }

  // ---- Vòng lặp -------------------------------------------------------------

  frame = (now) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    const wall = Date.now();
    const t = (wall - this.goAt) / 1000;

    if (t >= 0 && !this.hintShown) {
      this.hintShown = true;
      this.opts.notify('Dùng ← → (hoặc A/D, hoặc nút bên dưới) để né chướng ngại vật', 3500);
    }

    if (t >= 0 && !this.player.finished) {
      const events = stepPlayer(this.player, this.input, dt, this.layout, t);
      for (const e of events) this.handleEvent(e);
    }

    if (now - this.lastSend >= SEND_INTERVAL_MS && t >= -0.5) {
      this.lastSend = now;
      if (!this.player.finished || !this.sentFinal) {
        this.opts.send({ d: this.player.d, u: this.player.u });
        if (this.player.finished) this.sentFinal = true;
      }
    }

    this.updateHud(t, now);
    this.render(t, dt);
    this.raf = requestAnimationFrame(this.frame);
  };

  handleEvent(e) {
    if (e.type === 'hit') {
      this.shake = 0.4;
      this.opts.notify(e.kind === 'rock' ? 'Đá chắn đường! Bị đẩy lùi' : 'Bị búa quét trúng! Bị đẩy lùi', 1400);
      if (this.hud.flash) {
        this.hud.flash.classList.remove('on');
        void this.hud.flash.offsetWidth;
        this.hud.flash.classList.add('on');
      }
    } else if (e.type === 'boost') {
      this.opts.notify('Slime! Tăng tốc', 1000);
    } else if (e.type === 'checkpoint') {
      this.opts.notify(`Checkpoint ${e.index}!`, 1400);
    } else if (e.type === 'finish') {
      if (!this.finishedNotified) {
        this.finishedNotified = true;
        this.opts.notify('Về đích! Chờ đồng đội...', 4000);
        this.opts.onFinish?.();
      }
    }
  }

  updateHud(t, now) {
    if (now - this.lastHud < 100) return;
    this.lastHud = now;
    if (this.hud.countdown) {
      if (t < 0) {
        this.hud.countdown.hidden = false;
        this.hud.countdown.textContent = String(Math.ceil(-t));
      } else if (t < 0.7) {
        this.hud.countdown.hidden = false;
        this.hud.countdown.textContent = 'GO!';
      } else {
        this.hud.countdown.hidden = true;
      }
    }
    if (this.hud.time) this.hud.time.textContent = formatTime(Math.max(0, t));
    if (this.hud.speed) this.hud.speed.textContent = `${Math.round(this.player.v * 3.6)} km/h`;
  }

  render(t, dt) {
    const p = this.player;
    const selfX = centerX(p.d) + p.u;
    this.selfMesh.group.position.set(selfX, 0, p.d);
    this.selfMesh.group.rotation.y = Math.sin(t * 6) * 0.08 * (p.stun > 0 ? 4 : 1);

    for (const r of this.remotes.values()) {
      r.d += (r.target.d - r.d) * REMOTE_LERP;
      r.u += (r.target.u - r.u) * REMOTE_LERP;
      r.racer.group.position.set(centerX(r.d) + r.u, 0, r.d);
    }

    for (const h of this.hammers) {
      const u = hammerU(h.o, t);
      h.mesh.position.x = centerX(h.o.d) + u;
    }

    let shakeX = 0;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      shakeX = (Math.random() - 0.5) * this.shake * 2;
    }
    const camD = p.d;
    this.camera.position.set(
      centerX(camD - 4) + p.u * 0.5 + shakeX,
      7.5,
      camD - 13,
    );
    this.camera.lookAt(centerX(camD + 14) + p.u * 0.35, 1.2, camD + 14);
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    for (const [el, down, up] of this.touchHandlers) {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointerleave', up);
      el.removeEventListener('pointercancel', up);
    }
    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
    if (this.hud.progress) this.hud.progress.replaceChildren();
    if (this.hud.countdown) this.hud.countdown.hidden = true;
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}
