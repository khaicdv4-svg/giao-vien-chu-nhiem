'use strict';
// Danh sách trò chơi dùng chung (05/12/2026): thêm trò mới vào Thư viện là Trang chủ, Kho câu hỏi (Chơi ngay)… tự cập nhật.
// Chạy: node HOC-MA-VUI-BAN-CHINH/kiem-thu/tro-choi-chung.cjs   (HMV_CHROME=/duong/dan/chrome nếu cần)
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
(async () => {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html'; if (p.startsWith('/api/') || p === '/sw.js' || p.startsWith('/cau-hinh')) { r.writeHead(404); return r.end('{}'); } fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type(p) }); r.end(e ? '' : d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(opts); const errors = [];
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
    await page.goto(url); await page.waitForFunction(() => window.hmvGames && window.audioDB && (window.questionBankSets || []).some(s => s.id === 'mau-1-abcd'), null, { timeout: 20000 });
    await page.evaluate(() => openView('dashboard')); await page.waitForTimeout(400);
    const total = await page.evaluate(() => hmvGames.count());
    await check('Trang chủ hiện đúng số trò chơi của Thư viện (' + total + ')', async () => {
      await page.evaluate(() => openView('games')); await page.waitForTimeout(500);
      const cards = await page.$$eval('#games .game-library-card h3', e => e.map(h => h.textContent.trim()).filter(t => t !== 'Nốt nhạc vui')), names = await page.evaluate(() => hmvGames.list().map(g => g.title)); assert.equal(total, cards.length, 'số thẻ trong Thư viện: ' + cards.join(', ') + ' / ' + names.join(', '));
      await page.evaluate(() => openView('dashboard')); await page.waitForTimeout(300);
      assert.equal(await page.locator('#thGames').textContent(), String(total));
      assert.match(await page.locator('#thHome .th-games small').textContent(), new RegExp('^' + total + ' trò'));
    });
    const playList = async () => { await page.evaluate(() => openView('questions')); await page.waitForTimeout(300); await page.click('#questions [data-kho-play="mau-1-abcd"]'); const t = await page.$$eval('#khoModal [data-kho-start]', e => e.map(x => x.dataset.khoStart)); await page.click('#khoModal [data-kho-close]'); return t; };
    await check('Kho câu hỏi → Chơi ngay liệt kê mọi trò trong Thư viện có dùng Kho câu hỏi', async () => {
      const shown = await playList(), bank = await page.evaluate(() => hmvGames.bankGames().map(g => g.type));
      const missing = bank.filter(t => !shown.includes(t)); assert.deepEqual(missing, []);
    });
    await check('thêm một trò mới vào Thư viện → số trò ở Trang chủ tăng, “Chơi ngay” của Kho có trò mới', async () => {
      await page.evaluate(() => hmvGames.register({ type: 'tro-thu-moi', icon: '🧪', title: 'Trò thử mới', desc: 'Thử', tags: ['Cá nhân'] }));
      await page.evaluate(() => openView('dashboard')); await page.waitForTimeout(300);
      assert.equal(await page.locator('#thGames').textContent(), String(total + 1));
      assert.ok((await playList()).includes('tro-thu-moi'));
      await page.evaluate(() => openView('games')); await page.waitForTimeout(300);
      const lib = await page.evaluate(() => [...document.querySelectorAll('#games .game-library-card h3')].map(h => h.textContent.trim())); assert.ok(lib.includes('Trò thử mới'), lib.join(', '));
    });
    await check('trò không dùng Kho (bank: false) không hiện trong “Chơi ngay”', async () => {
      await page.evaluate(() => hmvGames.register({ type: 'tro-khong-kho', title: 'Trò không dùng kho', bank: false, tags: [] }));
      assert.ok(!(await playList()).includes('tro-khong-kho'));
    });
    if (await page.evaluate(() => !!hmvGames.get('bang-con'))) await check('Bảng con thông minh: có trong “Chơi ngay”, bấm vào là mở trò với bộ câu hỏi đã chọn', async () => {
      await page.evaluate(() => openView('questions')); await page.waitForTimeout(300);
      await page.click('#questions [data-kho-play="mau-1-abcd"]');
      await page.click('#khoModal [data-kho-start="bang-con"]'); await page.waitForTimeout(800);
      assert.equal(await page.evaluate(() => classroomGame.type), 'bang-con');
      assert.ok(await page.evaluate(() => (hmvC6QuestionsForGame('bang-con') || []).length > 0));
    });
    await check('không lỗi JavaScript', async () => assert.deepEqual(errors, []));
  } finally { await browser.close(); srv.close(); }
  console.log(`\n${pass}/${pass + failed.length} đạt`); if (failed.length) process.exit(1);
})();
