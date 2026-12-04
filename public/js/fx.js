// Hiệu ứng hạt: khói xì hơi, mảnh kính, bọt nước, chữ nổi.

import { INK, label } from './art/draw.js';

export class FX {
  constructor() {
    this.parts = [];
    this.texts = [];
    this.shakeT = 0;
    this.shakeMag = 0;
  }

  // Đám khói xì hơi nở ra và trôi theo hướng dir.
  puff(x, y, dx, dy, color = '#ffffff', n = 7) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 90;
      this.parts.push({
        type: 'puff',
        x: x + Math.cos(a) * 4,
        y: y + Math.sin(a) * 3,
        vx: dx * sp * 0.6 + Math.cos(a) * 25,
        vy: dy * sp * 0.6 + Math.sin(a) * 15 - 10,
        life: 0.8 + Math.random() * 0.4,
        t: 0,
        size: 6 + Math.random() * 6,
        color,
      });
    }
  }

  burst(x, y, n, colors, { speed = 180, life = 0.7, size = 5, gravity = 600, type = 'dot' } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.6);
      this.parts.push({
        type,
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - speed * 0.3,
        g: gravity,
        life: life * (0.7 + Math.random() * 0.5),
        t: 0,
        size: size * (0.6 + Math.random() * 0.8),
        color: colors[i % colors.length],
        rot: Math.random() * 6,
      });
    }
  }

  text(x, y, str, color = '#ffe45c', size = 40, dur = 1.1) {
    this.texts.push({ x, y, str, color, size, dur, t: 0 });
  }

  shake(mag = 6, dur = 0.3) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, dur);
  }

  update(dt) {
    for (const p of this.parts) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.g) p.vy += p.g * dt;
      if (p.type === 'puff') {
        p.vx *= 0.96;
        p.vy *= 0.96;
      } else if (p.type === 'dot') {
        p.vx *= 0.98;
      }
    }
    this.parts = this.parts.filter((p) => p.t < p.life);
    for (const tx of this.texts) tx.t += dt;
    this.texts = this.texts.filter((tx) => tx.t < tx.dur);
    this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.shakeT <= 0) this.shakeMag = 0;
  }

  // Lắc màn hình: trả về độ lệch hiện tại.
  offset() {
    if (this.shakeT <= 0) return { x: 0, y: 0 };
    const m = this.shakeMag * (this.shakeT / 0.3);
    return { x: (Math.random() - 0.5) * m, y: (Math.random() - 0.5) * m };
  }

  draw(ctx) {
    for (const p of this.parts) {
      const k = p.t / p.life;
      ctx.save();
      if (p.type === 'puff') {
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + k * 1.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = (1 - k) * 0.7;
        ctx.strokeStyle = 'rgba(42,32,80,0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (p.type === 'shard') {
        ctx.globalAlpha = 1 - k;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot + p.t * 8);
        ctx.fillStyle = 'rgba(190,240,255,0.85)';
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-p.size, -p.size * 0.5);
        ctx.lineTo(p.size, -p.size * 0.2);
        ctx.lineTo(p.size * 0.3, p.size * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const tx of this.texts) {
      const k = tx.t / tx.dur;
      const rise = k * 40;
      const alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const pop = 1 + Math.max(0, 0.25 - k) * 2;
      ctx.save();
      ctx.translate(tx.x, tx.y - rise);
      ctx.scale(pop, pop);
      label(ctx, tx.str, 0, 0, tx.size, tx.color, alpha);
      ctx.restore();
    }
  }
}

export const FX_INK = INK;
