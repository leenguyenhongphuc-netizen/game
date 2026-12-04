// Đường đua và chướng ngại vật. Không phụ thuộc DOM hay Three.js nên có thể test bằng node.
// Vị trí trên đường đua: d = quãng đường dọc theo đường, u = vị trí ngang (âm: trái, dương: phải).

import { CHAPTERS } from '../shared/chapters.js';

export const LANE = 5; // nửa chiều rộng làn đua có thể đi
export const ROAD_HALF = LANE + 1.2; // nửa chiều rộng mặt đường hiển thị
export const TRACK_STEP = 4; // khoảng cách lấy mẫu khi dựng mặt đường

// Đường đua uốn lượn theo trục x khi đi dọc theo trục z (d).
export function centerX(d) {
  return Math.sin(d * 0.006) * 9 + Math.sin(d * 0.017 + 1) * 3;
}

// Bộ sinh số giả ngẫu nhiên có seed, để mọi máy dựng cùng một đường đua.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIFFICULTY = {
  1: { rock: 12, hammer: 4, slime: 6 },
  2: { rock: 18, hammer: 8, slime: 6 },
  3: { rock: 24, hammer: 12, slime: 7 },
};

export function buildLayout(chapter) {
  const rnd = mulberry32(chapter.id * 7919 + chapter.length);
  const cfg = DIFFICULTY[chapter.id] ?? DIFFICULTY[3];
  const start = 140;
  const end = chapter.length - 90;
  const kinds = [
    ...Array(cfg.rock).fill('rock'),
    ...Array(cfg.hammer).fill('hammer'),
    ...Array(cfg.slime).fill('slime'),
  ];
  // Xáo trộn để các loại chướng ngại vật không xếp thành khối.
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  const spacing = (end - start) / kinds.length;
  const obstacles = kinds.map((type, i) => {
    const d = start + (i + 0.5) * spacing + (rnd() - 0.5) * spacing * 0.5;
    const base = { type, d: Math.round(d * 10) / 10 };
    if (type === 'hammer') {
      return {
        ...base,
        amp: LANE - 1.2,
        w: 1.4 + chapter.id * 0.45 + rnd() * 0.4,
        ph: rnd() * Math.PI * 2,
        u: 0,
      };
    }
    const u = (rnd() * 2 - 1) * (LANE - 1.4);
    return { ...base, u: Math.round(u * 10) / 10 };
  });

  const checkpoints = [];
  for (let d = 300; d < chapter.length - 50; d += 300) {
    checkpoints.push({ d, index: checkpoints.length + 1 });
  }

  // Cây cọ và đá trang trí hai bên đường (không ảnh hưởng va chạm).
  const decor = [];
  for (let d = 20; d < chapter.length; d += 22 + rnd() * 18) {
    const side = rnd() < 0.5 ? -1 : 1;
    decor.push({
      d,
      u: side * (ROAD_HALF + 3 + rnd() * 9),
      kind: rnd() < 0.7 ? 'palm' : 'rock',
      scale: 0.8 + rnd() * 0.7,
    });
  }

  return { obstacles, checkpoints, decor, length: chapter.length, theme: chapter.theme };
}

export function getChapter(index) {
  return CHAPTERS[index];
}
