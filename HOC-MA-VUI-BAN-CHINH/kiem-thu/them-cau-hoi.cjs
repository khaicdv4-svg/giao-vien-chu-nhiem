'use strict';
// Thêm câu hỏi vào bộ có sẵn trong Kho câu hỏi (05/12/2026).
// Chạy: node HOC-MA-VUI-BAN-CHINH/kiem-thu/them-cau-hoi.cjs   (HMV_CHROME=/duong/dan/chrome nếu cần)
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream';
(async () => {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html'; if (p.startsWith('/api/') || p === '/sw.js') { r.writeHead(404); return r.end('{}'); } fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type(p) }); r.end(e ? '' : d); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(opts); const errors = [];
  try {
    for (const width of [1280, 390]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } }); const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(width + ': ' + e.message)); page.on('dialog', d => d.accept());
      await page.goto(url); await page.waitForFunction(() => window.audioDB && Array.isArray(window.questionBankSets) && window.questionBankSets.some(s => s.id === 'mau-1-abcd'), null, { timeout: 20000 });
      const SET = 'mau-1-abcd';
      const count = () => page.evaluate(id => window.questionBankSets.find(s => s.id === id).questions.length, SET);
      const before = await count();
      await page.evaluate(() => window.openView('questions')); await page.waitForTimeout(300);
      await check(width + ': menu ⋯ của mỗi bộ có “＋ Thêm câu hỏi”, bấm vào mở hộp sửa có sẵn một câu mới để trống', async () => {
        await page.click('#questions .kho-card:has([data-kho-view="' + SET + '"]) .kho-more summary');
        await page.click('#questions [data-kho-addto="' + SET + '"]');
        await page.waitForSelector('#khoModal .kho-newq');
        assert.equal(await page.locator('#khoModal .kho-newq').count(), 1);
        assert.equal(await page.locator('#khoModal .kho-newq [data-field="text"]').inputValue(), '');
        assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.dataset.field), 'text');
      });
      await check(width + ': điền câu A–B–C–D mới, bấm nút “＋ Thêm câu hỏi” dưới câu cuối thêm một câu để trống, lưu → bộ tăng đúng 1 câu, câu trống bị bỏ', async () => {
        const row = page.locator('#khoModal .kho-newq').first();
        await row.locator('[data-field="text"]').fill('Số liền sau của 99 là số nào?');
        await row.locator('[data-field="answers"]').fill('98\n100\n101\n90');
        await row.locator('[data-field="key"]').fill('B');
        await page.click('#khoModal .kho-addq-end');
        assert.equal(await page.locator('#khoModal .kho-newq').count(), 2);
        assert.equal(await page.evaluate(() => { const b = document.querySelector('#khoModal .kho-addq-end'), l = document.querySelector('#khoModal .kho-questions'); return b.previousElementSibling === l && l.lastElementChild.classList.contains('kho-newq'); }), true, 'nút cuối phải nằm ngay dưới câu cuối');
        await page.click('#khoModal [data-kho-save]'); await page.waitForSelector('#khoModal', { state: 'detached' });
        assert.equal(await count(), before + 1);
        const q = await page.evaluate(id => { const s = window.questionBankSets.find(x => x.id === id); return s.questions[s.questions.length - 1]; }, SET);
        assert.equal(q.text, 'Số liền sau của 99 là số nào?'); assert.equal(q.correct, 1); assert.equal(q.correctAnswer, '100'); assert.equal(q.answerKeyValid, true); assert.ok(q.id);
      });
      await check(width + ': câu mới còn sau khi tải lại trang (đã lưu IndexedDB)', async () => {
        await page.reload(); await page.waitForFunction(() => window.audioDB && Array.isArray(window.questionBankSets) && window.questionBankSets.some(s => s.id === 'mau-1-abcd'), null, { timeout: 20000 }); await page.waitForTimeout(600);
        assert.equal(await count(), before + 1);
      });
      await check(width + ': câu mới thiếu khóa đáp án → báo lỗi, không lưu', async () => {
        await page.evaluate(() => window.openView('questions')); await page.waitForTimeout(300);
        await page.click('#questions [data-kho-view="' + SET + '"]'); await page.click('#khoModal [data-kho-addto="' + SET + '"]');
        await page.waitForSelector('#khoModal .kho-newq');
        await page.locator('#khoModal .kho-newq [data-field="text"]').fill('Câu thiếu đáp án');
        await page.click('#khoModal [data-kho-save]'); await page.waitForTimeout(200);
        assert.match(await page.locator('#khoEditStatus').textContent(), /Câu \d+:/);
        assert.equal(await count(), before + 1);
        await page.click('#khoModal .kho-newq [data-kho-delq]'); await page.click('#khoModal [data-kho-save]');
        await page.waitForSelector('#khoModal', { state: 'detached' });
        assert.equal(await count(), before + 1);
      });
      await ctx.close();
    }
    await check('không lỗi JavaScript', async () => assert.deepEqual(errors, []));
  } finally { await browser.close(); srv.close(); }
  console.log(`\n${pass}/${pass + failed.length} đạt`); if (failed.length) process.exit(1);
})();
