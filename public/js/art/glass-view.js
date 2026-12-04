// Vẽ cảnh "Bưng kính qua hàng rào": nhìn từ bên hông, hai thợ bưng tấm kính,
// nền nhà máy nhiều lớp đi theo tốc độ khác nhau để có cảm giác chiều sâu.

import { PAL, INK, ellipse, circle, shape, face, cloud, sun, rr, label } from './draw.js';
import { GLASS } from '../sim/glass.js';

export const W = 960;
export const H = 540;
const GROUND = 430;
const ANCHOR = 380; // vị trí màn hình của tâm tấm kính

export function screenX(wx, camX) {
  return wx - camX + ANCHOR;
}

function drawBackground(ctx, camX, t) {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#7cd6ff');
  g.addColorStop(0.65, '#ffe7c2');
  g.addColorStop(1, '#ffd6a0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, GROUND);
  sun(ctx, 820, 100, 38, t);
  // Mây trôi chậm
  cloud(ctx, ((200 - camX * 0.08) % 1100 + 1100) % 1100 - 100, 80, 1.0);
  cloud(ctx, ((620 - camX * 0.08) % 1100 + 1100) % 1100 - 100, 140, 0.8, 0.85);

  // Lớp xa: nhà máy có ống khói, nhả khói
  const far = -camX * 0.12;
  ctx.fillStyle = '#c9b6e0';
  for (let i = 0; i < 6; i++) {
    const bx = ((i * 260 + far) % 1560 + 1560) % 1560 - 200;
    rr(ctx, bx, GROUND - 150, 180, 150, 6);
    ctx.fill();
    ctx.fillStyle = '#b7a2d4';
    ctx.fillRect(bx + 150, GROUND - 230, 26, 80);
    ctx.fillStyle = '#c9b6e0';
    for (let k = 0; k < 2; k++) {
      const ph = (t * 0.4 + i * 0.3 + k * 0.5) % 1;
      ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - ph)})`;
      ctx.beginPath();
      ctx.arc(bx + 163 + ph * 26, GROUND - 240 - ph * 60, 10 + ph * 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#c9b6e0';
  }

  // Ngọn hải đăng xa với cửa sổ kính
  const lh = ((camX * 0.2 + 500) % 2400 + 2400) % 2400 - 300;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(lh - 30, GROUND - 60);
  ctx.lineTo(lh - 10, GROUND - 260);
  ctx.lineTo(lh + 10, GROUND - 260);
  ctx.lineTo(lh + 30, GROUND - 60);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  const glow = ctx.createRadialGradient(lh, GROUND - 270, 4, lh, GROUND - 270, 60);
  glow.addColorStop(0, 'rgba(255,250,200,0.9)');
  glow.addColorStop(1, 'rgba(255,250,200,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lh, GROUND - 270, 60, 0, Math.PI * 2);
  ctx.fill();

  // Lớp giữa: nhà mái ngói
  const mid = -camX * 0.4;
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 200 + mid) % 1800 + 1800) % 1800 - 220;
    const hgt = 90 + ((i * 37) % 60);
    ctx.fillStyle = i % 2 ? '#ffb4a2' : '#ff9e8a';
    rr(ctx, bx, GROUND - hgt, 150, hgt, 4);
    ctx.fill();
    ctx.fillStyle = '#e8735f';
    ctx.beginPath();
    ctx.moveTo(bx - 8, GROUND - hgt);
    ctx.lineTo(bx + 75, GROUND - hgt - 42);
    ctx.lineTo(bx + 158, GROUND - hgt);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    for (let w = 0; w < 2; w++) {
      rr(ctx, bx + 24 + w * 70, GROUND - hgt + 22, 36, 30, 5);
      ctx.fill();
    }
  }
}

function drawGround(ctx, camX, t) {
  ctx.fillStyle = '#8fd46a';
  ctx.fillRect(0, GROUND - 6, W, 14);
  ctx.fillStyle = '#e8b86a';
  ctx.fillRect(0, GROUND + 8, W, H - GROUND);
  // Gạch lát đường chạy theo tốc độ tiến của đội
  const off = ((-camX) % 80 + 80) % 80;
  ctx.strokeStyle = 'rgba(120,70,20,0.35)';
  ctx.lineWidth = 2;
  for (let x = -80 + off; x < W + 80; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND + 8);
    ctx.lineTo(x - 20, H);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,70,20,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, GROUND + 40);
  ctx.lineTo(W, GROUND + 40);
  ctx.stroke();
}

function drawCrate(ctx, x, w, h) {
  rr(ctx, x, GROUND - h, w, h, 6);
  ctx.fillStyle = '#d9a05b';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.strokeStyle = '#a86b33';
  ctx.lineWidth = 3;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 4, GROUND - (h * i) / 3);
    ctx.lineTo(x + w - 4, GROUND - (h * i) / 3);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x + 6, GROUND - h + 6);
  ctx.lineTo(x + w - 6, GROUND - 6);
  ctx.moveTo(x + w - 6, GROUND - h + 6);
  ctx.lineTo(x + 6, GROUND - 6);
  ctx.stroke();
  face(ctx, x + w / 2, GROUND - h * 0.55, 9, { mouth: 'worry', cheeks: false });
}

function drawWall(ctx, x, w, h) {
  // Hàng rào sọc vàng đen cảnh báo, gạch đỏ cam
  rr(ctx, x, GROUND - h, w, h, 8);
  ctx.fillStyle = '#ff8c5a';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.save();
  rr(ctx, x, GROUND - h, w, h, 8);
  ctx.clip();
  ctx.fillStyle = '#ffd23f';
  for (let i = -2; i < w / 14 + 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 28, GROUND - h + 22);
    ctx.lineTo(x + i * 28 + 14, GROUND - h + 22);
    ctx.lineTo(x + i * 28 + 4, GROUND - h + 40);
    ctx.lineTo(x + i * 28 - 10, GROUND - h + 40);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(120,40,20,0.4)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 3; r++) {
    ctx.beginPath();
    ctx.moveTo(x + 4, GROUND - 14 - r * 16);
    ctx.lineTo(x + w - 4, GROUND - 14 - r * 16);
    ctx.stroke();
  }
  face(ctx, x + w / 2, GROUND - h * 0.45, 10, { mouth: 'grit', cheeks: false });
}

function drawPit(ctx, x, w, t) {
  // Hố nước: mép đất, nước sâu, bọt nổi lên
  ctx.save();
  rr(ctx, x - 4, GROUND - 4, w + 8, 80, 12);
  ctx.fillStyle = '#7a4a22';
  ctx.fill();
  ctx.clip();
  const g = ctx.createLinearGradient(0, GROUND, 0, GROUND + 70);
  g.addColorStop(0, '#2fb3e6');
  g.addColorStop(1, '#14507a');
  ctx.fillStyle = g;
  ctx.fillRect(x, GROUND - 2, w, 80);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, GROUND, w * 0.45, 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.9 + i / 3) % 1;
    ctx.globalAlpha = 1 - ph;
    circle(ctx, x + w * (0.25 + i * 0.25), GROUND + 10 + ph * 30, 4, 'rgba(255,255,255,0.8)', 1.5);
    ctx.globalAlpha = 1;
  }
  // Mép bờ có cỏ
  ctx.fillStyle = '#8fd46a';
  ctx.beginPath();
  ctx.moveTo(x - 6, GROUND - 2);
  ctx.quadraticCurveTo(x, GROUND - 14, x + 12, GROUND - 4);
  ctx.lineTo(x + w - 12, GROUND - 4);
  ctx.quadraticCurveTo(x + w, GROUND - 14, x + w + 6, GROUND - 2);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function drawCheckpoint(ctx, x) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, GROUND);
  ctx.lineTo(x, GROUND - 120);
  ctx.stroke();
  shape(ctx, '#ffd23f', 3, (c) => {
    c.moveTo(x, GROUND - 120);
    c.lineTo(x + 70, GROUND - 106);
    c.lineTo(x, GROUND - 92);
    c.closePath();
  });
  label(ctx, 'ĐIỂM DỪNG', x + 34, GROUND - 106, 13, '#ffffff');
}

function drawFinishTower(ctx, x, t) {
  // Hải đăng Mặt Trời: cửa sổ kính phát sáng
  shape(ctx, '#ffffff', 4, (c) => {
    c.moveTo(x - 70, GROUND);
    c.lineTo(x - 40, GROUND - 320);
    c.lineTo(x + 40, GROUND - 320);
    c.lineTo(x + 70, GROUND);
    c.closePath();
  });
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#ff9ab5' : '#ffd23f';
    ctx.fillRect(x - 40 + i * 0.1, GROUND - 60 - i * 65, 80, 14);
  }
  const glow = ctx.createRadialGradient(x, GROUND - 330, 6, x, GROUND - 330, 120);
  glow.addColorStop(0, 'rgba(255,250,200,1)');
  glow.addColorStop(1, 'rgba(255,250,200,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, GROUND - 330, 120 + Math.sin(t * 3) * 6, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, x, GROUND - 330, 30, '#ffe45c', 4);
  label(ctx, 'MẶT TRỜI', x, GROUND - 390, 20, '#ffffff');
}

// Thợ bưng kính, nhìn từ bên hông, mặt quay sang phải.
export function drawWorker(ctx, x, footY, o) {
  const airborne = footY < GROUND - 1;
  const ph = o.phase;
  ctx.save();
  ctx.translate(x, footY);
  // Chân
  for (const side of [-1, 1]) {
    const swing = airborne ? (side < 0 ? 0.5 : -0.2) : Math.sin(ph + (side < 0 ? 0 : Math.PI)) * 0.55;
    ctx.save();
    ctx.translate(side * 6, -34);
    ctx.rotate(swing);
    rr(ctx, -6, 0, 12, 34, 5);
    ctx.fillStyle = '#4a5a8a';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#2a2050';
    ctx.beginPath();
    ctx.ellipse(4, 34, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Thân áo + quần yếm
  rr(ctx, -15, -86, 30, 56, 9);
  ctx.fillStyle = o.shirt;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  rr(ctx, -13, -50, 26, 22, 6);
  ctx.fillStyle = o.overall;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = o.overall;
  ctx.fillRect(-9, -72, 5, 22);
  ctx.fillRect(4, -72, 5, 22);
  ctx.strokeRect(-9, -72, 5, 22);
  ctx.strokeRect(4, -72, 5, 22);
  circle(ctx, 0, -40, 3, '#ffe45c', 1.5);
  // Đầu, mũ bảo hiểm
  circle(ctx, 2, -106, 17, o.skin, 3);
  face(ctx, 4, -104, 17, { look: { x: 1, y: 0 }, blink: o.blink, mouth: o.mouth, cheeks: true });
  shape(ctx, o.helmet, 3, (c) => {
    c.arc(2, -106, 19, Math.PI * 1.02, Math.PI * 1.98);
    c.lineTo(24, -104);
    c.lineTo(-18, -104);
    c.closePath();
  });
  rr(ctx, -4, -124, 26, 6, 3);
  ctx.fillStyle = o.helmet;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawArm(ctx, sx, sy, hx, hy, color) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.stroke();
  circle(ctx, hx, hy, 6, '#ffd3ad', 2.5);
}

function drawPane(ctx, mx, yL, yR, cracks, t) {
  const hl = { x: mx - 82, y: yL };
  const hr = { x: mx + 82, y: yR };
  ctx.save();
  // Tấm kính: hình chữ nhật nghiêng theo độ lệch hai tay
  const ang = Math.atan2(hr.y - hl.y, hr.x - hl.x);
  ctx.translate(mx, (yL + yR) / 2);
  ctx.rotate(ang);
  const len = Math.hypot(hr.x - hl.x, hr.y - hl.y);
  rr(ctx, -len / 2, -8, len, 16, 5);
  const g = ctx.createLinearGradient(0, -8, 0, 8);
  g.addColorStop(0, 'rgba(230,255,255,0.95)');
  g.addColorStop(1, 'rgba(120,200,240,0.85)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Ánh phản chiếu chạy qua mặt kính
  const sh = ((t * 0.6) % 1) * len - len / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.moveTo(sh - 10, -8);
  ctx.lineTo(sh + 6, -8);
  ctx.lineTo(sh - 4, 8);
  ctx.lineTo(sh - 20, 8);
  ctx.closePath();
  ctx.fill();
  // Vết nứt
  if (cracks > 0) {
    ctx.strokeStyle = 'rgba(40,40,70,0.9)';
    ctx.lineWidth = 2;
    for (let i = 0; i < cracks; i++) {
      const cx0 = -len / 4 + i * (len / 5);
      ctx.beginPath();
      ctx.moveTo(cx0, -8);
      ctx.lineTo(cx0 + 6, -2);
      ctx.lineTo(cx0 - 2, 3);
      ctx.lineTo(cx0 + 4, 8);
      ctx.stroke();
    }
  }
  ctx.restore();
  return { hl, hr };
}

export function renderGlass(ctx, rs, layout, fx, t) {
  const camX = rs.x;
  const off = fx.offset();
  ctx.save();
  ctx.translate(off.x, off.y);
  drawBackground(ctx, camX, t);
  drawGround(ctx, camX, t);

  for (const cp of layout.checkpoints) {
    const sx = screenX(cp.x, camX);
    if (sx > -100 && sx < W + 100) drawCheckpoint(ctx, sx);
  }
  for (const o of layout.obstacles) {
    const sx = screenX(o.x, camX);
    if (sx > W + 120 || sx < -160) continue;
    if (o.kind === 'crate') drawCrate(ctx, sx, o.w, o.h);
    else if (o.kind === 'wall') drawWall(ctx, sx, o.w, o.h);
    else if (o.kind === 'pit') drawPit(ctx, sx, o.w, t);
  }
  if (layout.length - camX < W) drawFinishTower(ctx, screenX(layout.length, camX), t);

  const dyL = rs.L.y;
  const dyR = rs.R.y;
  const fL = GROUND - dyL;
  const fR = GROUND - dyR;
  const xL = ANCHOR - GLASS.SEP;
  const xR = ANCHOR + GLASS.SEP;
  const mx = ANCHOR;
  const hL = { x: mx - 60, y: fL - 96 };
  const hR = { x: mx + 60, y: fR - 96 };

  const respawning = rs.respawn > 0;
  ctx.save();
  if (respawning) ctx.globalAlpha = 0.4;
  const phase = rs.t * 14;
  const airL = dyL > 0.5;
  const airR = dyR > 0.5;
  const mood = rs.blocked || rs.stall > 0 ? 'worry' : airL || airR ? 'o' : 'happy';
  // Hai thợ: thợ Tí (trái) màu vàng, thợ Tèo (phải) màu xanh
  drawWorkerWithArms(ctx, xL, fL, { phase, helmet: PAL.yellow, shirt: '#ff6b5b', overall: '#3d7bff', skin: '#ffd3ad', mouth: mood, blink: Math.sin(t * 2.1) > 0.97 }, hL, rs, 'L');
  drawWorkerWithArms(ctx, xR, fR, { phase: phase + Math.PI, helmet: PAL.orange, shirt: '#5ee06b', overall: '#21a179', skin: '#f5c59a', mouth: mood, blink: Math.sin(t * 1.7 + 1) > 0.97 }, hR, rs, 'R');
  ctx.restore();

  drawPane(ctx, mx, hL.y, hR.y, 3 - rs.health, t);
  fx.draw(ctx);
  ctx.restore();
}

function drawWorkerWithArms(ctx, x, footY, o, hand, rs, side) {
  drawWorker(ctx, x, footY, o);
  // Cánh tay vươn ra giữ tấm kính
  const shoulder = { x: x + (side === 'L' ? -6 : 6), y: footY - 78 };
  drawArm(ctx, shoulder.x, shoulder.y, hand.x, hand.y, o.shirt);
}
