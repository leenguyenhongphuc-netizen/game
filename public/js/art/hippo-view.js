// Vẽ cảnh "Chuyến phao hà mã": camera phía sau và cao, đường sông theo phối cảnh,
// hai chú hà mã ngồi trên phao, xì hơi ra khói.

import { PAL, INK, ellipse, circle, face, cloud, sun, palm, rock, label } from './draw.js';
import { curve, HIPPO } from '../sim/hippo.js';

export const W = 960;
export const H = 540;
const HORIZON = 210;
const CAM_H = 5.2;
const FOCAL = 520;
const CAM_BACK = 15;

export function camFor(rs) {
  const camS = rs.s - CAM_BACK;
  const camLat = curve(camS) + rs.e * 0.55;
  return { camS, camLat };
}

// Chiếu điểm (s, lat) lên màn hình. Trả về null nếu nằm sau camera.
export function project(s, lat, cam) {
  const z = s - cam.camS;
  if (z < 0.6) return null;
  const k = FOCAL / (z + 4);
  return {
    x: W / 2 + (curve(s) + lat - cam.camLat) * k,
    y: HORIZON + CAM_H * k,
    k,
    z,
  };
}

function drawSky(ctx, t, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  g.addColorStop(0, '#6fd2ff');
  g.addColorStop(0.7, '#bff0ff');
  g.addColorStop(1, PAL.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 40);
  sun(ctx, 790, 110, 34, t);
  const drift = -cam.camS * 0.6;
  cloud(ctx, ((140 + drift) % 1100 + 1100) % 1100 - 120, 90, 1.1);
  cloud(ctx, ((520 + drift * 0.6) % 1100 + 1100) % 1100 - 120, 60, 0.8, 0.85);
  cloud(ctx, ((900 + drift * 0.4) % 1100 + 1100) % 1100 - 120, 130, 0.7, 0.8);
}

function drawHills(ctx, cam) {
  ctx.fillStyle = '#9ad8ee';
  ctx.beginPath();
  ctx.moveTo(0, HORIZON + 6);
  for (let x = 0; x <= W; x += 40) {
    const y = HORIZON - 18 - Math.sin((x + cam.camLat * 30) * 0.02) * 14 - Math.cos(x * 0.05) * 6;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, HORIZON + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6cc7de';
  ctx.beginPath();
  ctx.moveTo(0, HORIZON + 6);
  for (let x = 0; x <= W; x += 36) {
    const y = HORIZON - 6 - Math.sin((x - cam.camLat * 45) * 0.03 + 1) * 10;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, HORIZON + 6);
  ctx.closePath();
  ctx.fill();
}

function drawGroundAndRiver(ctx, cam, t) {
  // Đất cát toàn màn hình phía dưới đường chân trời.
  ctx.fillStyle = PAL.sand;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // Dải cỏ và cát xen kẽ theo khoảng cách để tạo cảm giác chuyển động.
  const slices = [];
  let z = 0.6;
  while (z < 170) {
    slices.push(z);
    z *= 1.045;
  }
  const edge = (zz, lat) => {
    const s = cam.camS + zz;
    const k = FOCAL / (zz + 4);
    return { x: W / 2 + (curve(s) + lat - cam.camLat) * k, y: HORIZON + CAM_H * k };
  };

  for (let i = 0; i < slices.length - 1; i++) {
    const z0 = slices[i];
    const z1 = slices[i + 1];
    const s0 = cam.camS + z0;
    const band = Math.floor(s0 / 6) % 2 === 0;
    // Mặt đất: dải cỏ xanh hai bên bờ
    for (const side of [-1, 1]) {
      const a = edge(z0, side * (HIPPO.BANK + 0.4));
      const b = edge(z1, side * (HIPPO.BANK + 0.4));
      const c = edge(z1, side * 80);
      const d = edge(z0, side * 80);
      ctx.fillStyle = band ? PAL.grass : PAL.grassDark;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    }
    // Mặt nước
    const a = edge(z0, -HIPPO.BANK);
    const b = edge(z1, -HIPPO.BANK);
    const c = edge(z1, HIPPO.BANK);
    const d = edge(z0, HIPPO.BANK);
    ctx.fillStyle = band ? PAL.water : '#27a6dc';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
    // Sóng gợn trắng: vị trí theo thế giới nên trôi cùng dòng nước
    if (Math.floor(s0 / 6) % 3 === 0) {
      const wave = Math.sin(t * 2 + s0 * 0.3) * 1.2;
      const p = edge(z0, wave * 1.2);
      const q = edge(z0, -HIPPO.BANK * 0.4 + wave);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = Math.max(1, 6 * FOCAL / (z0 + 4) * 0.02);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
  }

  // Mép bờ đậm
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    slices.forEach((zz, i) => {
      const p = edge(zz, side * HIPPO.BANK);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }

  // Sương mù ở chân trời làm cảnh xa nhạt đi
  const fog = ctx.createLinearGradient(0, HORIZON - 10, 0, HORIZON + 140);
  fog.addColorStop(0, 'rgba(200,240,255,0.9)');
  fog.addColorStop(1, 'rgba(200,240,255,0)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, HORIZON - 10, W, 150);
}

function drawDecor(ctx, cam, layout, t) {
  const items = [];
  for (const d of layout.decor) {
    const p = project(d.s, d.lat, cam);
    if (!p || p.z > 170) continue;
    items.push({ z: p.z, p, d });
  }
  items.sort((a, b) => b.z - a.z);
  for (const { p, d } of items) {
    if (d.kind === 'palm') {
      palm(ctx, p.x, p.y, 7 * p.k * d.size, d.lat > 0 ? -0.12 : 0.12, 1);
    } else {
      rock(ctx, p.x, p.y, 1.5 * p.k * d.size, t, false);
    }
  }
}

function drawObstacles(ctx, cam, layout, t) {
  const items = [];
  for (const o of layout.obstacles) {
    const p = project(o.s, o.e, cam);
    if (!p || p.z > 170) continue;
    items.push({ z: p.z, p, o });
  }
  items.sort((a, b) => b.z - a.z);
  for (const { p, o } of items) {
    if (o.kind === 'rock') {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 1.7 * p.k, 0.5 * p.k, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(40,40,80,0.25)';
      ctx.fill();
      ctx.restore();
      rock(ctx, p.x, p.y + 0.2 * p.k, 1.6 * p.k, t, true);
    } else if (o.kind === 'slime') {
      const rx = 2.2 * p.k;
      const ry = rx * 0.42;
      const g = ctx.createRadialGradient(p.x - rx * 0.3, p.y - ry * 0.2, rx * 0.1, p.x, p.y, rx);
      g.addColorStop(0, '#d9ff9a');
      g.addColorStop(1, '#4fd62f');
      ellipse(ctx, p.x, p.y, rx, ry, g, Math.max(2, rx * 0.06));
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(p.x - rx * 0.35, p.y - ry * 0.25, rx * 0.2, ry * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const ph = (t * 1.3 + i / 3) % 1;
        const bx = p.x + Math.cos(i * 2.1) * rx * 0.55;
        const by = p.y - ph * ry * 1.6 - ry * 0.3;
        ctx.globalAlpha = 1 - ph;
        circle(ctx, bx, by, rx * 0.09, 'rgba(255,255,255,0.8)', 1.5);
        ctx.globalAlpha = 1;
      }
    } else if (o.kind === 'whirl') {
      const R = 2.9 * p.k;
      const ry = R * 0.42;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, R, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#1b5f8f';
      ctx.fill();
      ctx.lineWidth = Math.max(2, R * 0.05);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 4; i++) {
        const r = R * (0.9 - i * 0.2);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r, r * 0.42, t * (i % 2 ? 2 : -2.4), t * 1.5 + i, t * 1.5 + i + Math.PI * 1.3);
        ctx.stroke();
      }
      ctx.restore();
      ellipse(ctx, p.x, p.y, R, ry, null, Math.max(2, R * 0.05));
    }
  }
}

function drawFinish(ctx, cam, layout, t) {
  const p = project(layout.length, 0, cam);
  if (!p || p.z > 170) return;
  for (const side of [-1, 1]) {
    const q = project(layout.length, side * BANK_LAT, cam);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(q.x - 5 * q.k * 0.1, q.y - 9 * q.k, Math.max(4, 0.8 * q.k), 9 * q.k);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(q.x - 5 * q.k * 0.1, q.y - 9 * q.k, Math.max(4, 0.8 * q.k), 9 * q.k);
  }
  const a = project(layout.length, -BANK_LAT, cam);
  const b = project(layout.length, BANK_LAT, cam);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 9 * a.k);
  ctx.lineTo(b.x, b.y - 9 * b.k);
  ctx.lineTo(b.x, b.y - 7.4 * b.k);
  ctx.lineTo(a.x, a.y - 7.4 * a.k);
  ctx.closePath();
  const g = ctx.createLinearGradient(a.x, 0, b.x, 0);
  g.addColorStop(0, '#ffb347');
  g.addColorStop(1, '#ff6b9a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
  label(ctx, 'VỀ ĐÍCH!', (a.x + b.x) / 2, (a.y + b.y) / 2 - 8.2 * p.k, Math.max(14, 2.2 * p.k), '#ffffff');
}
const BANK_LAT = HIPPO.BANK;

// Hà mã: nhìn từ phía sau và trên, mặt hướng về camera. y là điểm ngồi trên phao.
export function drawHippo(ctx, x, y, R, color, o = {}) {
  const bob = o.moving ? Math.sin(o.t * 9) * R * 0.05 : 0;
  const squash = o.puffing ? 1.08 : 1;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(o.tilt || 0);
  ctx.scale(1 / squash, squash);
  // Thân
  ellipse(ctx, 0, -0.9 * R, 1.05 * R, 0.95 * R, color, Math.max(2, R * 0.07));
  ellipse(ctx, 0, -0.62 * R, 0.66 * R, 0.5 * R, 'rgba(255,255,255,0.28)', 0);
  // Chân ngắn
  for (const side of [-1, 1]) {
    ellipse(ctx, side * 0.78 * R, -0.12 * R, 0.3 * R, 0.2 * R, color, Math.max(2, R * 0.06));
  }
  // Đầu
  circle(ctx, 0, -2.15 * R, 0.95 * R, color, Math.max(2, R * 0.07));
  // Tai
  for (const side of [-1, 1]) {
    circle(ctx, side * 0.66 * R, -2.95 * R, 0.28 * R, color, Math.max(2, R * 0.06));
    circle(ctx, side * 0.66 * R, -2.95 * R, 0.14 * R, PAL.cheek, 0);
  }
  // Mõm
  ellipse(ctx, 0, -1.62 * R, 0.62 * R, 0.4 * R, '#f0ebff', Math.max(2, R * 0.05));
  for (const side of [-1, 1]) {
    circle(ctx, side * 0.22 * R, -1.68 * R, 0.07 * R, INK, 0);
  }
  // Mặt
  face(ctx, 0, -2.2 * R, 0.95 * R, {
    look: o.look || { x: 0, y: 0.3 },
    blink: o.blink,
    dizzy: o.stunned,
    mouth: o.puffing ? 'o' : o.stunned ? 'worry' : 'happy',
  });
  if (o.stunned) {
    for (let i = 0; i < 3; i++) {
      const a = o.t * 4 + (i * Math.PI * 2) / 3;
      circle(ctx, Math.cos(a) * 0.9 * R, -3.5 * R + Math.sin(a) * 0.25 * R, 0.1 * R, '#ffe45c', 1.5);
    }
  }
  ctx.restore();
}

// Vòng phao: vẽ ba lớp để có viền đậm và các mảng màu xen kẽ.
function drawRing(ctx, cx, cy, rx, ry, t, v) {
  const thick = rx * 0.42;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.lineWidth = thick + 6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  const segs = 12;
  const spin = t * (0.6 + v * 0.02);
  for (let i = 0; i < segs; i++) {
    const a0 = spin + (i / segs) * Math.PI * 2;
    const a1 = spin + ((i + 1) / segs) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, a0, a1);
    ctx.lineWidth = thick;
    ctx.strokeStyle = i % 2 ? PAL.white : PAL.pink;
    ctx.stroke();
  }
  // Viền trong
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - thick / 2 - 2, ry - thick / 2 - 2 * (ry / rx), 0, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  // Bóng dưới phao
  ctx.beginPath();
  ctx.ellipse(cx + 4, cy + ry * 0.55, rx * 1.02, ry * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,60,110,0.28)';
  ctx.fill();
  ctx.restore();
}

export function renderHippo(ctx, rs, layout, fx, t, banner = {}) {
  const cam = camFor(rs);
  ctx.save();
  // Rung nhẹ khi va chạm.
  const off = fx.offset();
  ctx.translate(off.x, off.y);
  drawSky(ctx, t, cam);
  drawHills(ctx, cam);
  drawGroundAndRiver(ctx, cam, t);
  drawDecor(ctx, cam, layout, t);
  drawFinish(ctx, cam, layout, t);
  drawObstacles(ctx, cam, layout, t);

  // Phao và hai chú hà mã
  const rp = project(rs.s, rs.e, cam);
  if (rp) {
    const rx = 1.7 * rp.k;
    const ry = rx * 0.55;
    const ringY = rp.y + 0.2 * rp.k;
    drawRing(ctx, rp.x, ringY, rx, ry, t, rs.v || 0);
    const R = rx * 0.4;
    const leftX = rp.x - rx * 0.62;
    const rightX = rp.x + rx * 0.62;
    const seat = ringY - ry * 0.1;
    const puffL = rs.puffL > 0 ? 1 : 0;
    const puffR = rs.puffR > 0 ? 1 : 0;
    const stunned = rs.stun > 0;
    const common = { t, moving: !rs.finished, stunned, tilt: stunned ? Math.sin(t * 20) * 0.08 : 0 };
    drawHippo(ctx, leftX, seat, R, banner.leftColor || '#a9a2d6', {
      ...common,
      puffing: puffL,
      blink: Math.sin(t * 2.3) > 0.97,
      look: { x: -0.2, y: 0.3 },
    });
    drawHippo(ctx, rightX, seat, R, banner.rightColor || '#9edcc8', {
      ...common,
      puffing: puffR,
      blink: Math.sin(t * 1.9 + 1) > 0.97,
      look: { x: 0.2, y: 0.3 },
    });
  }
  fx.draw(ctx);
  ctx.restore();
}

// Vị trí hà mã và hướng xì hơi, dùng để đặt khói xì.
export function puffAnchor(rs, side) {
  const cam = camFor(rs);
  const rp = project(rs.s, rs.e, cam);
  if (!rp) return null;
  const rx = 1.7 * rp.k;
  const ringY = rp.y + 0.2 * rp.k;
  const R = rx * 0.4;
  const x = side === 'L' ? rp.x - rx * 0.62 : rp.x + rx * 0.62;
  const seat = ringY - rx * 0.55 * 0.1;
  return { x, y: seat - 1.1 * R, dx: side === 'L' ? -0.6 : 0.6, dy: 0.8, ringX: rp.x, ringY, rx };
}
