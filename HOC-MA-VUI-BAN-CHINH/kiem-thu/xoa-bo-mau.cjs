'use strict';
// Bản 2.84: giáo viên xóa được bộ câu hỏi có sẵn (bộ mẫu), dọn Kho nhiều bộ một lúc, hoàn tác, khôi phục bộ mẫu,
// xóa từng câu trong Xem; bộ mẫu đã xóa không tự hiện lại và đi theo đồng bộ / Xuất – Nhập.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/xoa-bo-mau.cjs
// Máy chủ tĩnh tại chỗ, không gọi dịch vụ thật.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
const DEMO = require(path.join(APP, 'bo-cau-hoi-mau.js')); const XN = require(path.join(APP, 'xuat-nhap-du-lieu.js'));
const NDEMO = DEMO.sets.length, KEY = 'hmv_mau_da_xoa';
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream';
const MINE = { id: 'q7-set-cua-toi', name: 'Bộ của tôi', grade: 'Lớp 4', subject: 'Toán', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', questions: [1, 2, 3].map(i => ({ id: 'c' + i, kind: 'ABCD', type: 'ABCD', text: 'Câu của tôi ' + i, question: 'Câu của tôi ' + i, answers: ['1', '2', '3', '4'], options: ['1', '2', '3', '4'], correct: 0, correctAnswers: [0] })) };

(async () => {
  // ---------- Phần thuần ----------
  await check('Xuất / Nhập: tệp mang theo danh sách bộ mẫu đã xóa; Gộp thì hợp hai danh sách', async () => {
    assert.ok(XN.LS_DATA.test(KEY));
    const p = XN.plan({ ls: { [KEY]: '["mau-1-abcd"]' }, questionSets: [] }, { ls: { [KEY]: '["mau-2-dung-sai","mau-1-abcd"]' }, questionSets: [] }, 'merge', []);
    assert.deepEqual(JSON.parse(p.setLs[KEY]), ['mau-1-abcd', 'mau-2-dung-sai']);
  });
  await check('Đồng bộ mã ghép gửi kèm danh sách bộ mẫu đã xóa', async () => {
    assert.match(fs.readFileSync(path.join(APP, 'dong-bo.js'), 'utf8'), /LS_SYNC = .*hmv_mau_da_xoa/);
  });

  // ---------- Trên trình duyệt ----------
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    if (p.startsWith('/api/') || p === '/sw.js' || p === '/cau-hinh-dong-bo.json') { r.writeHead(404); return r.end('{}'); }
    fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type(p) }); r.end(e ? '' : d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(opts); const errors = [], dialogs = [];
  const demoCount = page => page.evaluate(() => questionBankSets.filter(s => /^mau-\d/.test(s.id)).length);
  const idbIds = page => page.evaluate(() => new Promise(ok => { const r = audioDB.transaction('questionSets').objectStore('questionSets').getAllKeys(); r.onsuccess = () => ok(r.result.map(String).sort()); }));
  const hidden = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '[]'), KEY);
  const kho = async page => { await page.evaluate(() => openView('questions')); await page.waitForSelector('#questions .kho-bank'); };
  const reload = async page => { await page.reload(); await page.waitForFunction(() => window.audioDB && window.hmvKho && questionBankSets.length > 0, null, { timeout: 20000 }); await page.waitForTimeout(1200); await kho(page); };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
  try {
    await page.goto(url);
    await page.waitForFunction(n => window.audioDB && window.hmvKho && questionBankSets.filter(s => /^mau-\d/.test(s.id)).length === n, NDEMO, { timeout: 20000 });
    await page.evaluate(s => new Promise(ok => { const tx = audioDB.transaction('questionSets', 'readwrite'); tx.objectStore('questionSets').put(s); tx.oncomplete = () => { questionBankSets.push(s); ok(); }; }), MINE);
    await kho(page);

    await check('Kho có nút “🗑 Dọn Kho”; menu ⋯ của bộ mẫu ghi “Xóa bộ mẫu…”', async () => {
      assert.ok(await page.$('#questions [data-kho-clean]'));
      assert.match(await page.textContent('#questions [data-kho-delete="mau-1-abcd"]'), /Xóa bộ mẫu/);
    });

    await check('Xóa một bộ mẫu: hỏi xác nhận, bộ biến mất, ghi vào danh sách đã xóa, hiện thanh Hoàn tác', async () => {
      await page.click('#questions .kho-card:has([data-kho-view="mau-1-abcd"]) .kho-more summary');
      dialogs.length = 0; await page.click('#questions [data-kho-delete="mau-1-abcd"]'); await page.waitForTimeout(400);
      assert.match(dialogs[0] || '', /bộ mẫu/); assert.equal(await demoCount(page), NDEMO - 1);
      assert.ok(!(await idbIds(page)).includes('mau-1-abcd')); assert.deepEqual(await hidden(page), ['mau-1-abcd']);
      assert.ok(await page.$('#questions [data-kho-undo]'));
    });

    await check('Bấm ↶ Hoàn tác → bộ quay lại, danh sách đã xóa trống', async () => {
      await page.click('#questions [data-kho-undo]'); await page.waitForTimeout(400);
      assert.equal(await demoCount(page), NDEMO); assert.ok((await idbIds(page)).includes('mau-1-abcd')); assert.deepEqual(await hidden(page), []);
      assert.ok(!(await page.$('#questions [data-kho-undo]')));
    });

    await check('Xóa lại rồi tải lại trang, kể cả khi app cập nhật (cờ nạp mẫu bị xóa): bộ mẫu không tự hiện lại', async () => {
      await page.click('#questions .kho-card:has([data-kho-view="mau-1-abcd"]) .kho-more summary');
      await page.click('#questions [data-kho-delete="mau-1-abcd"]'); await page.waitForTimeout(400);
      await reload(page); assert.equal(await demoCount(page), NDEMO - 1);
      await page.evaluate(() => Object.keys(localStorage).filter(k => /^hmv_demo_sets_v/.test(k)).forEach(k => localStorage.removeItem(k)));
      await reload(page); assert.equal(await demoCount(page), NDEMO - 1); assert.ok(!(await idbIds(page)).includes('mau-1-abcd'));
    });

    await check('Nút “↶ Khôi phục bộ mẫu (1)” → hộp liệt kê bộ đã xóa → Khôi phục → đủ lại', async () => {
      assert.match(await page.textContent('#questions [data-kho-demo]'), /Khôi phục bộ mẫu \(1\)/);
      await page.click('#questions [data-kho-demo]'); await page.waitForSelector('#khoModal [data-kho-restore="mau-1-abcd"]');
      await page.click('#khoModal [data-kho-restore="mau-1-abcd"]'); await page.waitForTimeout(500);
      assert.equal(await demoCount(page), NDEMO); assert.deepEqual(await hidden(page), []); assert.ok(!(await page.$('#khoModal')));
      assert.ok(!(await page.$('#questions [data-kho-demo]')));
    });

    await check('Dọn Kho: “Chọn tất cả bộ mẫu” → Xóa → Kho chỉ còn bộ của tôi, ghi rõ đã xóa hết bộ mẫu', async () => {
      await page.click('#questions [data-kho-clean]'); await page.waitForSelector('#khoModal .kho-clean-list');
      assert.ok(await page.isDisabled('#khoModal [data-kho-cleandel]'));
      await page.click('#khoModal [data-kho-cleanpick="demo"]');
      assert.match(await page.textContent('#khoModal [data-kho-cleandel]'), new RegExp('Xóa ' + NDEMO + ' bộ'));
      dialogs.length = 0; await page.click('#khoModal [data-kho-cleandel]'); await page.waitForTimeout(600);
      assert.match(dialogs[0] || '', new RegExp(NDEMO + ' bộ mẫu')); assert.ok(!(await page.$('#khoModal')));
      assert.equal(await demoCount(page), 0); assert.equal((await hidden(page)).length, NDEMO);
      assert.ok((await idbIds(page)).includes(MINE.id));
      assert.match(await page.textContent('#questions .kho-bank'), /đã xóa hết bộ mẫu/);
      await reload(page); assert.equal(await demoCount(page), 0);
    });

    await check('Khôi phục tất cả bộ mẫu một lần', async () => {
      await page.click('#questions [data-kho-demo]'); await page.click('#khoModal [data-kho-restoreall]'); await page.waitForTimeout(600);
      assert.equal(await demoCount(page), NDEMO); assert.deepEqual(await hidden(page), []);
    });

    await check('Xóa bộ của tôi qua Dọn Kho: cảnh báo nên xuất tệp trước; Hoàn tác lấy lại đủ câu', async () => {
      await page.click('#questions [data-kho-clean]'); await page.check('#khoModal [data-kho-pick][value="' + MINE.id + '"]');
      dialogs.length = 0; await page.click('#khoModal [data-kho-cleandel]'); await page.waitForTimeout(500);
      assert.match(dialogs[0] || '', /Xuất ra tệp/); assert.ok(!(await idbIds(page)).includes(MINE.id));
      await page.click('#questions [data-kho-undo]'); await page.waitForTimeout(400);
      assert.ok((await idbIds(page)).includes(MINE.id));
      assert.equal(await page.evaluate(id => questionBankSets.find(s => s.id === id).questions.length, MINE.id), 3);
    });

    await check('Xem bộ → 🗑 Xóa câu: bộ bớt một câu, tải lại vẫn giữ', async () => {
      await page.click('#questions [data-kho-view="mau-2-dung-sai"]'); await page.waitForSelector('#khoModal [data-kho-qdel="0"]');
      const n0 = await page.evaluate(() => questionBankSets.find(s => s.id === 'mau-2-dung-sai').questions.length);
      dialogs.length = 0; await page.click('#khoModal [data-kho-qdel="0"]'); await page.waitForTimeout(400);
      assert.match(dialogs[0] || '', /Xóa câu 1/);
      assert.equal(await page.evaluate(() => questionBankSets.find(s => s.id === 'mau-2-dung-sai').questions.length), n0 - 1);
      assert.equal(await page.$$eval('#khoModal .kho-question', l => l.length), n0 - 1);
      await page.evaluate(() => document.getElementById('khoModal')?.remove());
      await reload(page); assert.equal(await page.evaluate(() => questionBankSets.find(s => s.id === 'mau-2-dung-sai').questions.length), n0 - 1);
    });

    await check('Danh sách đến từ máy khác (đồng bộ): ẩn theo; máy kia khôi phục thì nạp lại', async () => {
      const id8 = DEMO.sets.find(s => /^mau-8-/.test(s.id)).id;
      await page.evaluate(([k, id]) => { localStorage.setItem(k, JSON.stringify([id])); return hmvKho.syncHidden(); }, [KEY, id8]);
      await page.waitForTimeout(500);
      assert.ok(!(await idbIds(page)).includes(id8)); assert.equal(await demoCount(page), NDEMO - 1);
      await page.evaluate(k => { localStorage.setItem(k, '[]'); return hmvKho.syncHidden(); }, KEY); await page.waitForTimeout(600);
      assert.ok((await idbIds(page)).includes(id8)); assert.equal(await demoCount(page), NDEMO);
    });

    await check('Điện thoại 390px: đầu Kho và hộp Dọn Kho không tràn ngang', async () => {
      await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
      const w = await page.evaluate(() => [document.querySelector('#questions .kho-title-actions').scrollWidth, document.querySelector('#questions .kho-title-actions').clientWidth, document.documentElement.scrollWidth]);
      assert.ok(w[0] <= w[1] + 1 && w[2] <= 391, 'đầu Kho tràn: ' + w);
      await page.click('#questions [data-kho-clean]'); await page.click('#khoModal [data-kho-cleanpick="demo"]');
      const d = await page.evaluate(() => { const b = document.querySelector('#khoModal .kho-dialog'); return [b.scrollWidth, b.clientWidth, document.documentElement.scrollWidth]; });
      assert.ok(d[0] <= d[1] + 1 && d[2] <= 391, 'hộp tràn: ' + d);
      await page.screenshot({ path: path.join(__dirname, 'files', 'don-kho-dien-thoai.png') }).catch(() => {});
      await page.click('#khoModal [data-kho-close]');
    });

    await check('không lỗi JavaScript', async () => { assert.deepEqual(errors, []); });
  } finally { await browser.close(); srv.close(); }
  console.log('\n' + pass + '/' + (pass + failed.length) + ' đạt'); process.exit(failed.length ? 1 : 0);
})();
