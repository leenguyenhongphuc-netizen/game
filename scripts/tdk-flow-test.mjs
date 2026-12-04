// Kiểm thử luồng đầy đủ của demo Tây Du Ký trong trình duyệt thật.
// Chạy: BASE=http://localhost:3000 OUT=/tmp/tdk/flow node scripts/tdk-flow-test.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const OUT = process.env.OUT || '/tmp/tdk/flow';
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => { results.push(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push('console: ' + m.text());
});

await page.goto(`${BASE}/tay-du-ky/index.html`);
await page.waitForSelector('#s-login.active');
await page.screenshot({ path: `${OUT}/01-login.png` });

// Đăng nhập
await page.fill('#login-name', 'Mít');
await page.click('#btn-login');
await page.waitForSelector('#s-intro.active');
check('đăng nhập chuyển sang giới thiệu', true);
await page.screenshot({ path: `${OUT}/02-intro.png` });

// Giới thiệu: bấm Tiếp đến hết
for (let i = 0; i < 4; i++) await page.click("#btn-next");
await page.waitForSelector('#s-select.active');
check('giới thiệu xong chuyển sang chọn nhân vật', true);

// Chọn nhân vật Ngộ Không
await page.click('#char-grid .char[data-kind="wukong"]');
await page.click('#btn-confirm-char');
await page.waitForSelector('#s-map.active');
const nodes = await page.locator('#map-grid .node').count();
check('bản đồ có 81 kiếp', nodes === 81, `(${nodes})`);
await page.screenshot({ path: `${OUT}/03-map.png` });

// Mở kiếp Lưu Sa hà (kiếp 6) và vào màn chơi
await page.click('#map-grid .node.open');
await page.waitForSelector('#s-brief.active');
await page.screenshot({ path: `${OUT}/04-brief.png` });
await page.click('#btn-play');
await page.waitForSelector('#s-game.active', { timeout: 60000 });
await page.waitForFunction(() => window.__tdk?.levelInstance?.(), null, { timeout: 60000 });
await page.waitForTimeout(1500);
const you = await page.textContent('#hud-you');
const ctrl0 = await page.evaluate(() => window.__tdk.levelInstance().controlled);
check('nhân vật đã chọn được điều khiển khi vào màn', ctrl0 === 'wukong', `(${ctrl0})`);
check('HUD hiện nhân vật đã chọn', you.includes('Ngộ Không'), `(${you})`);
await page.screenshot({ path: `${OUT}/05-game-start.png` });

// Đổi sang Bạch Long Mã (phím 5) để Đường Tăng do bot điều khiển; sau đó để bot tự làm
await page.keyboard.press('Digit5');
await page.waitForTimeout(300);
const ctrl5 = await page.evaluate(() => window.__tdk.levelInstance().controlled);
check('phím 5 đổi sang Bạch Long Mã', ctrl5 === 'bailongma', `(${ctrl5})`);

// Chờ checkpoint đầu tiên được lưu (Ngộ Không chưa được điều khiển nên bot làm)
let cpSeen = false;
const deadline = Date.now() + 120000;
let won = false;
while (Date.now() < deadline) {
  const st = await page.evaluate(() => {
    const s = window.__tdk.save();
    return { cp: s.levels['luu-sa-ha']?.cp?.name || null, done: !!s.levels['luu-sa-ha']?.done };
  });
  if (st.cp) cpSeen = true;
  if (st.done) { won = true; break; }
  await page.waitForTimeout(1500);
}
check('có checkpoint được lưu trong lúc chơi', cpSeen);
check('kiếp Lưu Sa hà được hoàn thành', won);
await page.waitForSelector('#win:not([hidden])', { timeout: 5000 }).catch(() => {});
const winVisible = await page.isVisible('#win');
check('hiện màn thắng', winVisible);
await page.screenshot({ path: `${OUT}/06-win.png` });

// Quay về bản đồ: nút đã mở thành đã qua
await page.click('#win-map');
await page.waitForSelector('#s-map.active');
const doneNode = await page.locator('#map-grid .node.done').count();
check('bản đồ đánh dấu kiếp đã qua', doneNode === 1);

// Lưu tiến trình sau khi tải lại trang
await page.reload();
await page.waitForSelector('#s-login.active');
const cont = await page.isVisible('#btn-continue');
check('tải lại trang vẫn nhớ tên (nút Tiếp tục)', cont);

console.log(results.join('\n'));
console.log('errors:', errors.length ? '\n' + errors.join('\n') : 'none');
await browser.close();
