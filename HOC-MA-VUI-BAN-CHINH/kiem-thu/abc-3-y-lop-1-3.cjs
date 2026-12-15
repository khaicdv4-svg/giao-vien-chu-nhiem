'use strict';
// Bản 2.82: lớp 1–3 được nhập câu trắc nghiệm 3 phương án A, B, C; lớp 4–5 vẫn cần đủ A–D để vào trò chơi.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/abc-3-y-lop-1-3.cjs
// Máy chủ tĩnh tại chỗ, không gọi dịch vụ thật.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
const ABC = (k = 0) => [1, 2, 3, 4, 5].map(i => `Câu ${i}: ${i + k} + 1 = ?\nA. ${i + k}\nB. ${i + k + 1}\nC. ${i + k + 2}\nĐáp án: B`).join('\n\n');
const GAMES_OK = ['tug', 'poll', 'balloon', 'raise-hand', 'gift', 'race', 'buzzer', 'paper-mode', 'bang-con'];
(async () => {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html'; if (p.startsWith('/api/') || p === '/sw.js' || p.startsWith('/cau-hinh')) { r.writeHead(404); return r.end('{}'); } fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type(p) }); r.end(e ? '' : d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(opts); const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(url); await page.waitForFunction(() => window.audioDB && window.hmvC7QuestionBank && window.hmvGames && window.hmvAbcOk, null, { timeout: 20000 });
  await check('Nhận lớp: Lớp 1, 2, 3 được 3 phương án; Lớp 4, 5 và "Lớp 1–5" thì không', async () => {
    const r = await page.evaluate(() => ['Lớp 1', 'Lớp 2', 'Lớp 3', 'Lớp 4', 'Lớp 5', 'Lớp 1–5', 'Lớp 1–3'].map(g => window.hmvAbcOk(3, { grade: g })));
    assert.deepEqual(r, [true, true, true, false, false, false, true]);
    assert.equal(await page.evaluate(() => window.hmvAbcOk(4, { grade: 'Lớp 5' })), true);
  });
  const importSet = async grade => {
    await page.evaluate(() => window.hmvC7QuestionBank.open()); await page.selectOption('#q7Grade', grade); await page.fill('#q7Subject', 'Toán'); await page.fill('#q7Topic', 'Phép cộng ' + grade); await page.fill('#q7Raw', ABC(grade === 'Lớp 4' ? 40 : 0));
    const n0 = await page.evaluate(() => window.questionBankSets.length); await page.click('#q7Save'); await page.waitForFunction(n => window.questionBankSets.length > n, n0, { timeout: 10000 });
    return page.evaluate(() => { const s = window.questionBankSets.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]; return { id: s.id, kinds: s.questions.map(q => q.kind + q.answers.length), use: Object.fromEntries(hmvGames.bankGames().map(g => [g.type, hmvC6UsableCount(g.type, s.id).count])) }; });
  };
  let s1;
  await check('Lớp 1: 5 câu A, B, C lưu thành dạng A–B–C–D, không báo lỗi', async () => { s1 = await importSet('Lớp 1'); assert.deepEqual(s1.kinds, Array(5).fill('ABCD3')); });
  await check('Lớp 1: các trò chơi trắc nghiệm nhận đủ 5 câu; Chinh phục tri thức (cần quyền 50:50) vẫn cần 4 phương án', async () => {
    GAMES_OK.forEach(t => assert.equal(s1.use[t], 5, t)); assert.equal(s1.use.millionaire, 0);
  });
  await check('Lớp 1: Kho không báo "Cần đủ bốn phương án", có nút Chơi ngay', async () => {
    await page.evaluate(() => openView('questions')); await page.waitForTimeout(300);
    const card = page.locator('#questions .kho-card', { hasText: 'Phép cộng Lớp 1' }).first();
    assert.doesNotMatch(await card.textContent(), /cần sửa/); assert.equal(await card.locator('[data-kho-play]').count(), 1);
  });
  await check('Lớp 1: chơi Kéo co hiện đúng 3 ô đáp án A, B, C', async () => {
    await page.evaluate(id => hmvC6PlayBankSet('tug', id), s1.id); await page.waitForTimeout(1200);
    const labels = await page.evaluate(() => [...document.querySelectorAll('#games button, #games .answer, #games [data-answer]')].filter(e => e.offsetParent && /^\s*[A-D]\s*[.:]/.test(e.textContent)).map(e => e.textContent.trim()[0]));
    assert.deepEqual([...new Set(labels)].sort(), ['A', 'B', 'C']);
    await page.evaluate(() => openView('dashboard'));
  });
  await check('Lớp 4: câu 3 phương án vẫn lưu (dùng Luyện tập) nhưng không vào trò chơi A–B–C–D như trước', async () => {
    const s4 = await importSet('Lớp 4'); assert.deepEqual(s4.kinds, Array(5).fill('SINGLE3'));
    Object.entries(s4.use).forEach(([t, n]) => assert.equal(n, 0, t));
  });
  await check('Không có lỗi trang', () => assert.deepEqual(errors, []));
  await browser.close(); srv.close();
  console.log(`\n${pass} đạt, ${failed.length} lỗi`); if (failed.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
