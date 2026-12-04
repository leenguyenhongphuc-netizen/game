// Chơi thử tự động: 2 trình duyệt, tạo phòng + vào phòng, qua cốt truyện, chơi và chụp màn hình.
// Chạy: node scripts/serve.mjs (cổng 3000) rồi: BASE=http://localhost:3000 node scripts/playtest.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

// Playwright có sẵn trên máy chạy thử; require để dùng được NODE_PATH.
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE || 'http://localhost:3000';
const OUT = process.env.OUT || '/tmp/playtest-shots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const errors = [];

// Cùng một context để hai trang chia sẻ BroadcastChannel (kênh ?transport=local).
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
async function openPlayer(name) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${name}] console: ${m.text()}`); });
  await page.goto(`${BASE}/?transport=local`);
  return page;
}

const active = (page) => page.evaluate(() => document.querySelector('.screen.active')?.id || '');

async function waitScreen(page, id, timeout = 15000) {
  await page.waitForFunction((s) => document.querySelector('.screen.active')?.id === s, id, { timeout });
}

const host = await openPlayer('host');
const guest = await openPlayer('guest');

await host.fill('#name', 'Mít');
await host.click('#btn-create');
await waitScreen(host, 'screen-lobby');
const code = (await host.textContent('#lobby-code')).trim();
console.log('room code', code);
await host.screenshot({ path: `${OUT}/01-lobby-host.png` });

await guest.fill('#name', 'Bơ');
await guest.fill('#code', code);
await guest.click('#btn-join');
await waitScreen(guest, 'screen-lobby');
await host.waitForFunction(() => document.querySelectorAll('#lobby-players li:not(.empty)').length >= 2, null, { timeout: 10000 });
await host.screenshot({ path: `${OUT}/02-lobby-two.png` });

await host.click('#btn-start');
// Cốt truyện: cả hai bấm "Tiếp" cho đến khi vào trận.
let shotStory = false;
const deadline = Date.now() + 120000;
while (Date.now() < deadline) {
  const [a, b] = [await active(host), await active(guest)];
  if (a === 'screen-game' && b === 'screen-game') break;
  for (const p of [host, guest]) {
    if ((await active(p)) === 'screen-story') {
      if (!shotStory) { await p.screenshot({ path: `${OUT}/03-story.png` }); shotStory = true; }
      const btn = p.locator('#btn-story');
      if (await btn.isVisible()) await btn.click().catch(() => {});
    }
  }
  await host.waitForTimeout(250);
}
console.log('screens', await active(host), await active(guest));

await host.waitForTimeout(800);
await host.screenshot({ path: `${OUT}/04-game-host.png` });
await guest.screenshot({ path: `${OUT}/05-game-guest.png` });

// Chơi: bên mình bấm xì hơi/nhảy liên tục trong 12 giây.
for (let i = 0; i < 24; i++) {
  await host.keyboard.press('Space');
  await guest.keyboard.press('Space');
  await host.waitForTimeout(500);
}
await host.screenshot({ path: `${OUT}/06-game-mid.png` });

const results = await Promise.race([
  waitScreen(host, 'screen-results', 240000).then(() => 'results'),
  waitScreen(host, 'screen-ending', 240000).then(() => 'ending'),
  host.waitForTimeout(240000).then(() => 'timeout'),
]);
console.log('after play:', results, await active(host));
await host.waitForTimeout(600);
await host.screenshot({ path: `${OUT}/07-end-host.png` });

console.log('errors:', errors.length ? errors.join('\n') : 'none');
await browser.close();
