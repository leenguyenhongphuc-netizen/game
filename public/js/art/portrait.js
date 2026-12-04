// Khung nhân vật cho màn cốt truyện: vẽ nhân vật đang nói sáng và nổi lên.

import { PAL, INK, rr, label } from './draw.js';
import { drawHippo, W as HW } from './hippo-view.js';
import { drawWorker } from './glass-view.js';

const HIPPO_COLORS = { Mập: '#a9a2d6', Bự: '#9edcc8' };
const WORKER_LOOK = {
  Tí: { helmet: PAL.yellow, shirt: '#ff6b5b', overall: '#3d7bff', skin: '#ffd3ad' },
  Tèo: { helmet: PAL.orange, shirt: '#5ee06b', overall: '#21a179', skin: '#f5c59a' },
};

export function drawPortrait(ctx, w, h, { mode, cast, speaker, t }) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7fd8ff');
  g.addColorStop(1, '#ffe8c4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#8fd46a';
  ctx.fillRect(0, h * 0.78, w, h * 0.22);
  ctx.fillStyle = '#2fb3e6';
  ctx.fillRect(0, h * 0.84, w, h * 0.16);

  const xs = [w * 0.33, w * 0.67];
  cast.forEach((name, i) => {
    const active = speaker === name;
    const bob = active ? Math.sin(t * 8) * 4 : 0;
    const scale = active ? 1.1 : 0.92;
    ctx.save();
    ctx.globalAlpha = active || !speaker ? 1 : 0.55;
    if (mode === 'hippo') {
      ctx.translate(xs[i], h * 0.82 + bob);
      ctx.scale(scale, scale);
      drawHippo(ctx, 0, 0, 34, HIPPO_COLORS[name] || '#a9a2d6', {
        t,
        look: { x: 0, y: 0.2 },
        puffing: active && Math.sin(t * 6) > 0.6,
        moving: active,
      });
    } else {
      ctx.translate(xs[i], h * 0.8 + bob);
      ctx.scale(scale * 1.05, scale * 1.05);
      drawWorker(ctx, 0, 0, {
        ...WORKER_LOOK[name],
        phase: t * 6 + i,
        mouth: active ? 'happy' : 'happy',
        blink: Math.sin(t * 2 + i) > 0.97,
      });
    }
    ctx.restore();
    label(ctx, name, xs[i], h * 0.12 + i * 0, Math.max(14, w * 0.045), active ? '#ffe45c' : '#ffffff', active ? 1 : 0.8);
  });
  ctx.restore();
}
