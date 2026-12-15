'use strict';
// Bản 2.79: nút "📤 Xuất ra tệp" đặt cạnh "📥 Nhập từ tệp" trong Kho câu hỏi; tệp do app xuất ra nhập lại được.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/xuat-nhap-bo.cjs
// Máy chủ tĩnh tại chỗ, không gọi dịch vụ thật. Dùng bộ câu hỏi mẫu có sẵn trong app.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), os = require('node:os'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream';
(async () => {
  // 1. Kiểm tra bộ đọc JSON trong Node với mọi bộ mẫu (7 dạng câu).
  const C7 = require(path.join(APP, 'question-bank-stage7.js')), DEMO = require(path.join(APP, 'bo-cau-hoi-mau.js'));
  for (const s of DEMO.sets) {
    await check('Node: nhập lại tệp xuất của "' + s.name + '"', () => {
      const raw = JSON.stringify({ format: 'HMV-question-set-v1', exportedAt: new Date().toISOString(), set: s });
      const out = C7.parseJSON(raw, {});
      assert.equal(out.length, s.questions.length, 'số câu');
      assert.equal(out.setName, s.name);
      out.forEach((q, i) => {
        const o = s.questions[i];
        assert.equal(q.text, o.text, 'nội dung câu ' + (i + 1));
        assert.deepEqual(q.reviewErrors, [], 'câu ' + (i + 1) + ' bị báo lỗi: ' + q.reviewErrors.join(', '));
        if (['SINGLE', 'ABCD', 'MULTI', 'TRUEFALSE'].includes(o.kind)) assert.deepEqual(q.correctAnswers, o.correctAnswers, 'đáp án câu ' + (i + 1));
        if (o.kind === 'MATCHING') assert.equal(q.pairs.length, o.pairs.length);
        if (o.kind === 'FILL' || o.kind === 'SHORT') assert.equal(q.answerText, o.answerText);
      });
    });
  }
  await check('Node: JSON kiểu cũ (mảng câu hỏi) vẫn đọc được', () => {
    const out = C7.parseJSON(JSON.stringify([{ question: '2 + 2 = ?', answers: ['3', '4', '5', '6'], correct: 1 }]), {});
    assert.equal(out.length, 1); assert.deepEqual(out[0].correctAnswers, [1]); assert.equal(out.setName, undefined);
  });

  // Lỗi thầy báo 15/12: câu "Những hình nào là khối lập phương?" bị coi là trùng, không lưu được.
  const raw = (opts) => 'Câu 1: Những hình nào là khối lập phương?\n' + opts.map((o, i) => 'ABCD'[i] + '. ' + o).join('\n') + '\nĐáp án: B';
  const old = C7.parseText(raw(['Hình 1 và 2', 'Hình 2 và 3', 'Hình 1 và 4', 'Hình 3 và 4']), {});
  await check('Node: cùng đề bài nhưng phương án khác thì KHÔNG bị coi là trùng', () => {
    const q = C7.parseText(raw(['Hình A và B', 'Hình A và C', 'Hình A và D', 'Hình B và C']), {}); C7.duplicates(q, old); assert.equal(q[0].duplicate, false);
  });
  await check('Node: cùng đề bài và cùng phương án thì vẫn là trùng', () => {
    const q = C7.parseText(raw(['Hình 1 và 2', 'Hình 2 và 3', 'Hình 1 và 4', 'Hình 3 và 4']), {}); C7.duplicates(q, old); assert.equal(q[0].duplicate, true);
  });

  // 2. Trên trình duyệt: hai nút cạnh nhau, xuất rồi nhập lại.
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    if (p.startsWith('/api/') || p === '/sw.js' || p === '/cau-hinh-dong-bo.json') { r.writeHead(404); return r.end('{}'); }
    fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type(p) }); r.end(e ? '' : d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(opts); const errors = [];
  for (const width of [1280, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true }); const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
    await page.goto(url); await page.waitForFunction(() => window.audioDB && (window.questionBankSets || []).length > 1, null, { timeout: 20000 });
    await page.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find(x => /Kho câu hỏi/.test(x.textContent) && x.offsetParent); if (b) b.click(); else if (typeof showPage === 'function') showPage('questions'); });
    await page.waitForSelector('.kho-io [data-kho-file]:visible', { timeout: 10000 });
    await check(width + 'px: nút Nhập và Xuất nằm cạnh nhau trên đầu Kho', async () => {
      const r = await page.evaluate(() => { const g = [...document.querySelectorAll('.kho-io')].find(x => x.offsetParent); const a = g.querySelector('[data-kho-file]').getBoundingClientRect(), b = g.querySelector('[data-kho-exportpick]').getBoundingClientRect(); return { a: [a.left, a.right, a.top], b: [b.left, b.right, b.top], ta: g.textContent }; });
      assert.match(r.ta, /Nhập từ tệp.*Xuất ra tệp/);
      assert.ok(Math.abs(r.a[2] - r.b[2]) < 2, 'cùng hàng'); assert.ok(Math.abs(r.b[0] - r.a[1]) < 3, 'sát nhau');
      await page.screenshot({ path: path.join(os.tmpdir(), 'kho-xuat-nhap-' + width + '.png') });
    });
    let file;
    await check(width + 'px: bấm Xuất ra tệp, chọn bộ, tải được tệp .json', async () => {
      await page.locator('.kho-io [data-kho-exportpick]:visible').first().click();
      await page.waitForSelector('#khoModal .kho-io-list li');
      await page.screenshot({ path: path.join(os.tmpdir(), 'kho-chon-xuat-' + width + '.png') });
      const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#khoModal .kho-io-list li').first().locator('[data-kho-export]').click()]);
      file = path.join(os.tmpdir(), 'xuat-' + width + '.json'); await dl.saveAs(file);
      const j = JSON.parse(fs.readFileSync(file, 'utf8')); assert.equal(j.format, 'HMV-question-set-v1'); assert.ok(j.set.questions.length > 0);
      await page.click('#khoModal [data-kho-close]');
    });
    await check(width + 'px: nhập lại tệp vừa xuất thành bộ mới, đủ câu, đúng tên', async () => {
      const j = JSON.parse(fs.readFileSync(file, 'utf8')); const before = await page.evaluate(() => window.questionBankSets.length);
      await page.locator('.kho-io [data-kho-file]:visible').first().click();
      await page.setInputFiles('#q7File', file); await page.click('#q7ReadFile');
      await page.waitForFunction(() => /nhận \d+ câu/.test(document.querySelector('#q7Status').textContent), null, { timeout: 10000 });
      const st = await page.textContent('#q7Status'); assert.doesNotMatch(st, /JSON cần là/);
      await page.uncheck('#q7SkipDup'); await page.click('#q7Save');
      await page.waitForFunction(n => window.questionBankSets.length > n, before, { timeout: 10000 });
      const s = await page.evaluate(() => window.questionBankSets[window.questionBankSets.length - 1] && window.questionBankSets.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]);
      assert.equal(s.questions.length, j.set.questions.length); assert.match(s.name, new RegExp('^' + j.set.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    });
    await check(width + 'px: dán câu trùng hẳn thì báo rõ lý do, bỏ dấu "Bỏ qua câu trùng" là lưu được', async () => {
      const txt = 'Câu 1: Những hình nào là khối lập phương?\nA. Hình A và B\nB. Hình A và C\nC. Hình A và D\nD. Hình B và C\nĐáp án: B';
      const add = async () => { await page.locator('.kho-add[data-kho-add]:visible').first().click(); await page.fill('#q7Raw', txt); await page.click('#q7Analyze'); await page.waitForFunction(() => /nhận \d+ câu/.test(document.querySelector('#q7Status').textContent)); };
      const n0 = await page.evaluate(() => window.questionBankSets.length);
      await add(); await page.click('#q7Save'); await page.waitForFunction(n => window.questionBankSets.length > n, n0, { timeout: 10000 });
      await add(); await page.click('#q7Save');
      const st = await page.textContent('#q7Status'); assert.match(st, /đã có trong Kho.*Bỏ qua câu trùng/);
      await page.uncheck('#q7SkipDup'); await page.click('#q7Save'); await page.waitForFunction(n => window.questionBankSets.length > n + 1, n0, { timeout: 10000 });
    });
    await check(width + 'px: dán câu rồi bấm lưu luôn (chưa bấm Phân tích) vẫn lưu được', async () => {
      const txt = 'Những hình nào là khối hộp chữ nhật?\nA. Hình 1 và 2\nB. Hình 2 và 3\nC. Hình 3 và 4\nĐáp án:B';
      const n0 = await page.evaluate(() => window.questionBankSets.length);
      await page.locator('.kho-add[data-kho-add]:visible').first().click(); await page.fill('#q7Raw', txt); await page.click('#q7Save');
      await page.waitForFunction(n => window.questionBankSets.length > n, n0, { timeout: 10000 });
      const q = await page.evaluate(() => window.questionBankSets.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0].questions);
      assert.equal(q.length, 1); assert.equal(q[0].answers.length, 3); assert.deepEqual(q[0].correctAnswers, [1]);
    });
    await check(width + 'px: dán câu thiếu đáp án rồi bấm lưu thì app phân tích, báo câu cần sửa, không lưu', async () => {
      const n0 = await page.evaluate(() => window.questionBankSets.length);
      await page.locator('.kho-add[data-kho-add]:visible').first().click(); await page.fill('#q7Raw', 'Câu 1: 2 + 3 = ?\nA. 4\nB. 5'); await page.click('#q7Save');
      await page.waitForTimeout(300); assert.match(await page.textContent('#q7Status'), /cần sửa/);
      assert.equal(await page.evaluate(() => window.questionBankSets.length), n0); assert.ok(await page.locator('#q7Preview tbody tr').count() >= 1, 'bảng xem trước phải hiện');
      await page.click('#qbStage7Modal footer [data-close]');
    });
    await ctx.close();
  }
  await check('Không có lỗi trang', () => assert.deepEqual(errors, []));
  await browser.close(); srv.close();
  console.log(`\n${pass} đạt, ${failed.length} lỗi`); if (failed.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
