// Thư viện vẽ dùng chung: nét viền đậm kiểu hoạt hình, khuôn mặt, mây, cọ, đá, mặt trời.

export const INK = '#2a2050';
export const PAL = {
  skyTop: '#7fd8ff',
  skyBottom: '#ffe8c4',
  water: '#2fb3e6',
  waterDeep: '#1f8fc9',
  sand: '#f6d89a',
  grass: '#8fd46a',
  grassDark: '#6cbb4e',
  pink: '#ff6b9a',
  white: '#fff7fb',
  yellow: '#ffd23f',
  orange: '#ff9f1c',
  green: '#5ee06b',
  lilac: '#a9a2d6',
  mint: '#9edcc8',
  cheek: '#ff9ab5',
  mouth: '#ff6b8a',
};

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Vẽ một hình rồi tô màu và viền đậm.
export function shape(ctx, fill, lw, fn, stroke = INK) {
  ctx.beginPath();
  fn(ctx);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function ellipse(ctx, x, y, rx, ry, fill, lw = 3, rot = 0) {
  shape(ctx, fill, lw, (c) => c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2));
}

export function circle(ctx, x, y, r, fill, lw = 3) {
  ellipse(ctx, x, y, r, r, fill, lw);
}

// Mặt cười đáng yêu: mắt to có ánh sáng, má hồng, miệng tuỳ tâm trạng.
// o: { r, look:{x,y}, blink, mouth:'smile'|'o'|'grit'|'worry'|'happy', cheeks, dizzy }
export function face(ctx, x, y, r, o = {}) {
  const look = o.look || { x: 0, y: 0 };
  const eyeR = r * 0.26;
  const eyeY = y - r * 0.12;
  const ex = r * 0.42;
  for (const side of [-1, 1]) {
    const cx = x + side * ex;
    if (o.dizzy) {
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath();
      ctx.arc(cx, eyeY, eyeR * 0.7, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const openY = o.blink ? 0.12 : 1;
    ctx.save();
    ctx.translate(cx, eyeY);
    ctx.scale(1, openY);
    ctx.beginPath();
    ctx.arc(0, 0, eyeR, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.strokeStyle = INK;
    ctx.stroke();
    if (!o.blink) {
      ctx.beginPath();
      ctx.arc(look.x * eyeR * 0.45, look.y * eyeR * 0.45 + eyeR * 0.08, eyeR * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(look.x * eyeR * 0.45 - eyeR * 0.2, look.y * eyeR * 0.45 - eyeR * 0.15, eyeR * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    ctx.restore();
  }
  if (o.cheeks !== false) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * r * 0.66, y + r * 0.22, r * 0.17, r * 0.11, 0, 0, Math.PI * 2);
      ctx.fillStyle = PAL.cheek;
      ctx.globalAlpha = 0.75;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  const my = y + r * 0.34;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, r * 0.08);
  ctx.strokeStyle = INK;
  if (o.mouth === 'o') {
    ctx.beginPath();
    ctx.ellipse(x, my + r * 0.04, r * 0.12, r * 0.15, 0, 0, Math.PI * 2);
    ctx.fillStyle = PAL.mouth;
    ctx.fill();
    ctx.stroke();
  } else if (o.mouth === 'grit') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.3, my);
    ctx.lineTo(x + r * 0.3, my);
    ctx.stroke();
  } else if (o.mouth === 'worry') {
    ctx.beginPath();
    ctx.arc(x, my + r * 0.2, r * 0.22, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (o.mouth === 'happy') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.3, my - r * 0.02);
    ctx.quadraticCurveTo(x, my + r * 0.34, x + r * 0.3, my - r * 0.02);
    ctx.fillStyle = PAL.mouth;
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(x, my - r * 0.06, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

// Đám mây bông.
export function cloud(ctx, x, y, s = 1, alpha = 0.95) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 26 * s, y - 10 * s, 28 * s, 0, Math.PI * 2);
  ctx.arc(x + 54 * s, y, 22 * s, 0, Math.PI * 2);
  ctx.arc(x + 26 * s, y + 6 * s, 24 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Mặt trời có tia sáng quay.
export function sun(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.15);
  ctx.strokeStyle = 'rgba(255, 221, 102, 0.8)';
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2);
    ctx.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6);
    ctx.stroke();
  }
  ctx.restore();
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.5);
  g.addColorStop(0, 'rgba(255,250,200,1)');
  g.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, x, y, r, '#ffe45c', 3);
}

// Cây cọ hoạt hình.
export function palm(ctx, x, y, h, lean = 0.15, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const tx = lean * h;
  shape(ctx, '#b77a4a', 3, (c) => {
    c.moveTo(-h * 0.04, 0);
    c.quadraticCurveTo(tx * 0.3, -h * 0.5, tx, -h);
    c.lineTo(tx + h * 0.04, -h);
    c.quadraticCurveTo(tx * 0.3 + h * 0.06, -h * 0.5, h * 0.04, 0);
    c.closePath();
  });
  const hx = tx;
  const hy = -h;
  const fronds = [
    [-1.2, 0.18],
    [-0.5, 0.2],
    [0.2, 0.22],
    [0.9, 0.2],
    [1.6, 0.18],
  ];
  for (const [a, len] of fronds) {
    const ang = -Math.PI / 2 + a;
    const L = h * len;
    const ex = hx + Math.cos(ang) * L;
    const ey = hy + Math.sin(ang) * L + Math.abs(a) * h * 0.12;
    shape(ctx, '#38b35a', 3, (c) => {
      c.moveTo(hx, hy);
      c.quadraticCurveTo((hx + ex) / 2, (hy + ey) / 2 - h * 0.14, ex, ey);
      c.quadraticCurveTo((hx + ex) / 2, (hy + ey) / 2 + h * 0.05, hx, hy);
      c.closePath();
    });
  }
  circle(ctx, hx, hy + 4, h * 0.05, '#8a5a2b', 2);
  ctx.restore();
}

// Hòn đá có mặt. grump: mặt cau có.
export function rock(ctx, x, y, r, t, grump = true) {
  ctx.save();
  ctx.translate(x, y);
  shape(ctx, '#7d8aa6', 3, (c) => {
    c.moveTo(-r, 0);
    c.quadraticCurveTo(-r * 1.05, -r * 1.0, -r * 0.2, -r * 1.05);
    c.quadraticCurveTo(r * 0.9, -r * 1.1, r, -r * 0.1);
    c.quadraticCurveTo(r * 1.05, r * 0.2, r * 0.6, 0);
    c.quadraticCurveTo(0, r * 0.12, -r, 0);
    c.closePath();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.6, r * 0.3, r * 0.14, -0.4, 0, Math.PI * 2);
  ctx.fill();
  if (grump) {
    face(ctx, 0, -r * 0.45, r * 0.5, { mouth: 'worry', cheeks: false, look: { x: 0, y: 0 }, blink: Math.sin(t * 1.7) > 0.985 });
  }
  ctx.restore();
}

// Chữ có viền dày, dùng cho hiệu ứng nổi.
export function label(ctx, text, x, y, size, color = '#ffffff', alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `900 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(4, size * 0.22);
  ctx.strokeStyle = INK;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
