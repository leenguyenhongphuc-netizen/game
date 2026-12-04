// Nạp mô hình nhân vật 3D (glTF có khung xương) và gắn đạo cụ theo từng vai.
// Nguồn mô hình: Xbot, Soldier (Mixamo, qua ví dụ của three.js) và Horse (three.js examples).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const BASE = new URL('./models/', import.meta.url).href;
const loader = new GLTFLoader();
const cache = new Map();

function loadGltf(file) {
  if (!cache.has(file)) {
    cache.set(
      file,
      new Promise((resolve, reject) => loader.load(BASE + file, resolve, undefined, reject))
    );
  }
  return cache.get(file);
}

// height: chiều cao người (đơn vị thế giới). length: chiều dài lớn nhất (cho ngựa).
const SPEC = {
  tangseng: { file: 'Xbot.glb', height: 1.85, idle: 'idle', walk: 'walk', tint: 0xf2a33a, skipTint: [] },
  wukong: { file: 'Soldier.glb', height: 1.9, idle: 'Idle', walk: 'Walk', tint: 0xb9672f, skipTint: ['Visor'] },
  bajie: { file: 'Xbot.glb', height: 1.75, idle: 'idle', walk: 'walk', tint: 0xf4a3bf, skipTint: [] },
  shaseng: { file: 'Soldier.glb', height: 1.85, idle: 'Idle', walk: 'Walk', tint: 0x3f9e9a, skipTint: ['Visor'] },
  bailongma: { file: 'Horse.glb', length: 2.4, idle: null, walk: 'horse_A_', tint: 0xf4f7fb, skipTint: [] },
};

function tintModel(model, spec) {
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.material = o.material.clone();
    // Vật liệu gốc có độ kim loại (metalness) cao khiến mô hình tối khi đổ bóng: đưa về vật liệu vải/da.
    o.material.metalness = 0;
    o.material.roughness = 0.7;
    // Ngựa có màu theo đỉnh (vertex color) làm ra màu nâu: bỏ đi để lấy màu trắng đã chọn.
    if (o.geometry?.attributes?.color) {
      o.geometry.deleteAttribute('color');
      o.material.vertexColors = false;
    }
    const name = o.material.name || '';
    if (o.material.color && !spec.skipTint.some((s) => name.includes(s))) {
      o.material.color.setHex(spec.tint);
    }
  });
}

// Gắn đạo cụ vào xương (bone). offset tính theo đơn vị thế giới so với vị trí xương.
function attach(model, boneName, obj, offset = [0, 0, 0], rot = [0, 0, 0]) {
  const bone = model.getObjectByName(boneName);
  if (!bone) return null;
  bone.updateWorldMatrix(true, false);
  const wp = new THREE.Vector3();
  bone.getWorldPosition(wp);
  const ws = new THREE.Vector3();
  bone.getWorldScale(ws);
  const target = wp.add(new THREE.Vector3(...offset));
  bone.add(obj);
  obj.position.copy(bone.worldToLocal(target));
  obj.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z);
  obj.rotation.set(...rot);
  return obj;
}

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...extra });
}

function addProps(kind, model) {
  model.updateMatrixWorld(true);
  if (kind === 'tangseng') {
    // Vầng hào quang và cà sa đỏ
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 28), mat(0xffe45c, { emissive: 0xffe45c, emissiveIntensity: 0.5 }));
    attach(model, 'mixamorigHead', halo, [0, 0.2, 0], [Math.PI / 2, 0, 0]);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 24), mat(0xd7263d));
    attach(model, 'mixamorigNeck', sash, [0, -0.02, 0], [Math.PI / 2, 0, 0]);
  }
  if (kind === 'wukong') {
    // Mũ kim cô vàng và gậy Như Ý cầm ở tay phải
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.1, 16), mat(0xffc93c, { metalness: 0.6, roughness: 0.3 }));
    attach(model, 'mixamorigHead', crown, [0, 0.2, 0]);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.0, 10), mat(0x8b5a2b));
    attach(model, 'mixamorigRightHand', staff, [0, 0.55, 0]);
  }
  if (kind === 'bajie') {
    // Mõm và tai heo
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 14), mat(0xef86ab));
    attach(model, 'mixamorigHead', snout, [0, -0.03, 0.12], [Math.PI / 2, 0, 0]);
    const earGeo = new THREE.ConeGeometry(0.06, 0.13, 10);
    attach(model, 'mixamorigHead', new THREE.Mesh(earGeo, mat(0xef86ab)), [-0.1, 0.13, 0], [0, 0, 0.6]);
    attach(model, 'mixamorigHead', new THREE.Mesh(earGeo, mat(0xef86ab)), [0.1, 0.13, 0], [0, 0, -0.6]);
    // Cái cào cầm ở tay phải
    const rake = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8), mat(0x8b5a2b));
    attach(model, 'mixamorigRightHand', rake, [0, 0.5, 0]);
  }
  if (kind === 'shaseng') {
    // Râu và gánh hành lý trên vai
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 10), mat(0x3d3340));
    attach(model, 'mixamorigHead', beard, [0, -0.13, 0.07], [Math.PI, 0, 0]);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 8), mat(0x8b5a2b));
    attach(model, 'mixamorigSpine2', pole, [0, 0.2, 0], [0, 0, Math.PI / 2]);
    attach(model, 'mixamorigSpine2', new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), mat(0xc9895a)), [-0.5, 0.05, 0]);
    attach(model, 'mixamorigSpine2', new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), mat(0xc9895a)), [0.5, 0.05, 0]);
  }
  if (kind === 'bailongma') {
    // Yên và bờm xanh trên lưng ngựa (ngựa không có khung xương để gắn)
    const bbox = new THREE.Box3().setFromObject(model);
    const c = bbox.getCenter(new THREE.Vector3());
    const top = bbox.max.y;
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.6), mat(0xd7263d));
    saddle.position.set(c.x, top - 0.06, c.z);
    model.add(saddle);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, bbox.max.z - bbox.min.z), mat(0x6ec6ff));
    mane.position.set(c.x, top + 0.02, c.z);
    model.add(mane);
  }
}

// Nạp và chuẩn bị một nhân vật: chỉnh cỡ, đặt chân xuống đất, gắn đạo cụ, chuẩn bị hoạt ảnh.
export async function loadCharacter(kind) {
  const spec = SPEC[kind];
  const gltf = await loadGltf(spec.file);
  const model = cloneSkinned(gltf.scene);
  tintModel(model, spec);

  const wrap = new THREE.Group();
  wrap.add(model);
  wrap.updateMatrixWorld(true);
  const size0 = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const k = spec.height ? spec.height / size0.y : spec.length / Math.max(size0.x, size0.y, size0.z);
  model.scale.setScalar(k);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  model.position.x -= c.x;
  model.position.z -= c.z;
  model.position.y -= box.min.y;

  addProps(kind, model);
  wrap.updateMatrixWorld(true);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  let current = null;

  function play(name, timeScale = 1) {
    const a = actions[name];
    if (!a) return;
    a.timeScale = timeScale;
    if (a === current) return;
    a.reset().play();
    if (current) current.crossFadeTo(a, 0.2, false);
    current = a;
  }

  return {
    root: wrap,
    setMoving(moving, pace = 1) {
      if (moving) play(spec.walk, Math.max(0.4, Math.min(2, pace)));
      else if (spec.idle && actions[spec.idle]) play(spec.idle, 1);
      else if (current) current.timeScale = 0.15;
    },
    update(dt) {
      mixer.update(dt);
    },
  };
}
