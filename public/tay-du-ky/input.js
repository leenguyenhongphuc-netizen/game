// Điều khiển: bàn phím (máy tính) và cảm ứng (điện thoại).
// Bàn phím: WASD/mũi tên di chuyển; giữ E để làm việc; F để cưỡi/xuống ngựa; Q để đổi nhân vật; 1-5 chọn nhân vật; R chơi lại.
// Cảm ứng: cần gạt bên trái để di chuyển; nút LÀM VIỆC (giữ), CƯỠI, ĐỔI ở bên phải.

const KEYNUM = {
  Digit1: 'tangseng',
  Digit2: 'wukong',
  Digit3: 'bajie',
  Digit4: 'shaseng',
  Digit5: 'bailongma',
};

export const input = {
  joy: { x: 0, z: 0 },
  work: false,
  actions: new Set(),
  onSelect: null,
  onReset: null,
};

const down = new Set();

export function bindKeys() {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    if (e.code === 'KeyE') input.work = true;
    if (e.code === 'KeyF' || e.code === 'Space') input.actions.add('ride');
    if (e.code === 'KeyQ') input.actions.add('switch');
    if (KEYNUM[e.code] && input.onSelect) input.onSelect(KEYNUM[e.code]);
    if (e.code === 'KeyR' && input.onReset) input.onReset();
  });
  window.addEventListener('keyup', (e) => {
    down.delete(e.code);
    if (e.code === 'KeyE') input.work = false;
  });
  window.addEventListener('blur', () => {
    down.clear();
    input.work = false;
    input.joy = { x: 0, z: 0 };
  });
}

function keyAxes() {
  let x = 0;
  let z = 0;
  if (down.has('KeyA') || down.has('ArrowLeft')) x -= 1;
  if (down.has('KeyD') || down.has('ArrowRight')) x += 1;
  if (down.has('KeyW') || down.has('ArrowUp')) z -= 1;
  if (down.has('KeyS') || down.has('ArrowDown')) z += 1;
  const len = Math.hypot(x, z);
  return len ? { x: x / len, z: z / len } : { x: 0, z: 0 };
}

// Hướng di chuyển: cần gạt nếu có, không thì bàn phím.
export function moveAxes() {
  if (Math.hypot(input.joy.x, input.joy.z) > 0.01) return input.joy;
  return keyAxes();
}

// Lấy một hành động một lần (cưỡi, đổi nhân vật).
export function takeAction(name) {
  if (input.actions.has(name)) {
    input.actions.delete(name);
    return true;
  }
  return false;
}

// Gắn điều khiển cảm ứng. Các phần tử do index.html cung cấp.
export function bindTouch() {
  const joy = document.getElementById('joy');
  const knob = document.getElementById('joy-knob');
  const RADIUS = 56;
  let active = null;

  const setKnob = (dx, dz) => {
    knob.style.transform = `translate(${dx}px, ${dz}px)`;
  };
  const reset = () => {
    active = null;
    input.joy = { x: 0, z: 0 };
    setKnob(0, 0);
  };

  joy.addEventListener('pointerdown', (e) => {
    active = e.pointerId;
    joy.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  joy.addEventListener('pointermove', (e) => {
    if (e.pointerId !== active) return;
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dz = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dz);
    if (len > RADIUS) {
      dx = (dx / len) * RADIUS;
      dz = (dz / len) * RADIUS;
    }
    setKnob(dx, dz);
    const mag = Math.min(1, len / RADIUS);
    input.joy = mag < 0.12 ? { x: 0, z: 0 } : { x: dx / RADIUS, z: dz / RADIUS };
  });
  joy.addEventListener('pointerup', reset);
  joy.addEventListener('pointercancel', reset);

  const work = document.getElementById('btn-work');
  const hold = (on) => (e) => {
    e.preventDefault();
    input.work = on;
  };
  work.addEventListener('pointerdown', hold(true));
  work.addEventListener('pointerup', hold(false));
  work.addEventListener('pointercancel', hold(false));
  work.addEventListener('pointerleave', hold(false));

  document.getElementById('btn-ride').addEventListener('click', () => input.actions.add('ride'));
  document.getElementById('btn-switch').addEventListener('click', () => input.actions.add('switch'));
}
