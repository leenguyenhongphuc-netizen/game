// Kiểm thử nhanh demo Lưu Sa hà: để bot tự chơi, chụp ảnh, ghi lỗi console.
// Chạy: BASE=http://localhost:3112 OUT=/tmp/tdk node scripts/tdk-smoke.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://localhost:3000';
const OUT = process.env.OUT || '/tmp/tdk';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !m.text().includes('GL Driver'))) errors.push(`${m.type()}: ${m.text()}`); });

await page.goto(`${BASE}/tay-du-ky/index.html`);
await page.waitForFunction(() => !!window.__tdk, null, { timeout: 15000 });
await page.waitForTimeout(1500);
// Không có người chơi: đưa quyền điều khiển cho Bạch Long Mã (đứng yên), để Đường Tăng do bot điều khiển.
await page.evaluate(() => window.__tdk.setControlled('bailongma'));
await page.screenshot({ path: `${OUT}/01-start.png` });

const started = Date.now();
let last = null;
while (Date.now() - started < 150000) {
  last = await page.evaluate(() => window.__tdk.state);
  if (last.won) break;
  await page.waitForTimeout(2000);
}
console.log('final state', JSON.stringify(last));
await page.screenshot({ path: `${OUT}/02-end.png` });
console.log('errors:', errors.length ? errors.join('\n') : 'none');
await browser.close();
