// Playtest tự động cho 2 người chơi (cần server đang chạy và Playwright đã cài).
// Chạy: PORT=3000 npm start (terminal khác) rồi: node tests/playtest.e2e.cjs
// Biến tuỳ chọn: URL (mặc định http://localhost:3000/), SHOTS (thư mục ảnh chụp).
// Lưu ý: ván đua mất khoảng 2 phút vì người chơi thứ hai không bấm phím nên bị kẹt ở đá.
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:3000/';
const fs = require('fs');
const os = require('os');
const SHOTS = process.env.SHOTS || require('path').join(os.tmpdir(), 'lxbb-shots');
fs.mkdirSync(SHOTS, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const mk = async (name) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${name}] console: ${m.text()}`); });
    await page.goto(URL);
    return page;
  };
  const a = await mk('A');
  const b = await mk('B');
  await a.screenshot({ path: `${SHOTS}/01-title.png` });

  await a.fill('#name', 'An');
  await a.click('#btn-create');
  await a.waitForSelector('#screen-lobby.active', { timeout: 5000 });
  const code = (await a.textContent('#lobby-code')).trim();
  log('room code', code);

  await b.fill('#name', 'Bình');
  await b.fill('#code', code);
  await b.click('#btn-join');
  await b.waitForSelector('#screen-lobby.active', { timeout: 5000 });
  await a.waitForFunction(() => document.querySelectorAll('#lobby-players li').length === 2, null, { timeout: 5000 });
  await a.screenshot({ path: `${SHOTS}/02-lobby.png` });

  await a.click('#btn-start');
  for (const p of [a, b]) await p.waitForSelector('#screen-story.active', { timeout: 5000 });
  await a.waitForTimeout(1500);
  await a.screenshot({ path: `${SHOTS}/03-story.png` });

  // Bấm tiếp cho tới khi mọi người sẵn sàng
  for (const p of [a, b]) {
    for (let i = 0; i < 40; i++) {
      const active = await p.evaluate(() => document.getElementById('screen-race').classList.contains('active'));
      if (active) break;
      await p.evaluate(() => { const btn = document.getElementById('btn-story'); if (!btn.hidden) btn.click(); });
      await p.waitForTimeout(40);
    }
  }
  for (const p of [a, b]) await p.waitForSelector('#screen-race.active', { timeout: 10000 });
  log('race screen reached on both');

  await a.waitForTimeout(4200); // qua đếm ngược 3-2-1-GO
  await a.keyboard.down('ArrowRight');
  await a.waitForTimeout(2500);
  await a.keyboard.up('ArrowRight');
  await a.screenshot({ path: `${SHOTS}/04-race-a.png` });
  await b.screenshot({ path: `${SHOTS}/05-race-b.png` });
  const hud = await a.evaluate(() => ({
    time: document.getElementById('hud-time').textContent,
    speed: document.getElementById('hud-speed').textContent,
    marks: document.querySelectorAll('#hud-progress .progress-mark').length,
    chapter: document.getElementById('hud-chapter').textContent,
  }));
  log('HUD A', JSON.stringify(hud));
  const marksB = await b.evaluate(() => document.querySelectorAll('#hud-progress .progress-mark').length);
  log('marks on B', marksB);

  // Chờ về đích hoặc hết giờ
  await a.waitForSelector('#screen-results.active', { timeout: 200000 });
  await a.waitForTimeout(500);
  await a.screenshot({ path: `${SHOTS}/06-results.png` });
  log('results:', await a.textContent('#results-table tbody'));

  await a.click('#btn-next');
  for (const p of [a, b]) await p.waitForSelector('#screen-story.active', { timeout: 5000 });
  const chapterLabel = await b.textContent('#story-chapter');
  log('chapter 2 label on B:', chapterLabel);

  await b.click('#btn-exit-race').catch(() => {});
  await a.evaluate(() => document.getElementById('btn-leave').click());
  await a.waitForSelector('#screen-title.active', { timeout: 5000 });
  log('errors:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})().catch(async (e) => {
  console.error('FAILED', e.message);
  process.exitCode = 1;
});
