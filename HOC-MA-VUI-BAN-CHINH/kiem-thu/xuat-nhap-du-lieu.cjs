'use strict';
// Bản 2.83: Xuất / Nhập toàn bộ dữ liệu (mọi lớp, học sinh, Kho câu hỏi) – gộp, thay thế, hoàn tác.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/xuat-nhap-du-lieu.cjs
// Máy chủ tĩnh tại chỗ, không gọi dịch vụ thật. Tên học sinh là tên giả.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
const XN = require(path.join(APP, 'xuat-nhap-du-lieu.js'));
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream';
const Y = '2026–2027';
const wkey = (cls, user) => 'tk_workspace_' + encodeURIComponent(user || 'local-device') + '_' + encodeURIComponent(Y) + '_' + encodeURIComponent(cls);
const ws = (cls, list, user) => JSON.stringify({ userId: user || 'local-device', schoolYearId: Y, gradeId: cls.split('.')[0], classId: cls, students: list.map((n, i) => ({ name: n, team: (i % 4) + 1, score: 0, status: 'Có mặt' })), scores: [], questions: [], updatedAt: '2026-12-01T00:00:00.000Z' });
const SET = (id, name, when, n) => ({ id, name, grade: 'Lớp 4', subject: 'Toán', createdAt: when, updatedAt: when, questions: Array.from({ length: n || 2 }, (_, i) => ({ type: 'ABCD', question: name + ' câu ' + (i + 1), options: ['1', '2', '3', '4'], correct: 0 })) });
const N41 = ['Lê Văn Tèo', 'Trần Thị Mít', 'Phạm Văn Bưởi'], N42 = ['Đỗ Thị Na', 'Võ Văn Ổi'];

(async () => {
  // ---------- Phần thuần ----------
  await check('Gộp một lớp: thêm học sinh chưa có, không trùng tên (bỏ qua hoa thường, khoảng trắng)', async () => {
    const m = XN.mergeWorkspace(ws('4.1', ['An', 'Bình']), ws('4.1', ['bình ', 'Chi']), []);
    assert.deepEqual(JSON.parse(m.value).students.map(s => s.name), ['An', 'Bình', 'Chi']); assert.equal(m.added, 1);
  });
  await check('Gộp vào lớp đang là tên mẫu thì thay hết tên mẫu', async () => {
    const m = XN.mergeWorkspace(ws('4.1', ['Mẫu 1', 'Mẫu 2']), ws('4.1', N41), ['Mẫu 1', 'Mẫu 2', 'Mẫu 3']);
    assert.deepEqual(JSON.parse(m.value).students.map(s => s.name), N41); assert.ok(m.replacedDemo);
  });
  await check('Tệp từ máy có mã giáo viên khác được chuyển về mã của máy này (cả danh mục lớp)', async () => {
    const meta = 'tk_classmeta_' + encodeURIComponent('gv-a') + '_' + encodeURIComponent(Y) + '_4.9';
    const out = XN.remapUser({ [wkey('4.1', 'gv-a')]: ws('4.1', N41, 'gv-a'), [meta]: '{}' }, 'gv-b');
    assert.ok(out[wkey('4.1', 'gv-b')]); assert.equal(JSON.parse(out[wkey('4.1', 'gv-b')]).userId, 'gv-b');
    assert.ok(out['tk_classmeta_gv-b_' + encodeURIComponent(Y) + '_4.9']);
  });
  await check('Bộ câu hỏi trùng mã: gộp giữ bản sửa sau cùng; giống hệt thì giữ nguyên', async () => {
    const local = { ls: {}, questionSets: [SET('a', 'A', '2026-12-01'), SET('b', 'B', '2026-12-10')] };
    const file = { ls: {}, questionSets: [SET('a', 'A mới', '2026-12-05'), SET('b', 'B cũ', '2026-12-02'), SET('c', 'C', '2026-12-03')] };
    const p = XN.plan(local, file, 'merge', []);
    assert.deepEqual(p.putSets.map(s => s.id).sort(), ['a', 'c']); assert.equal(p.report.setsUpdated, 1); assert.equal(p.report.setsKept, 1); assert.equal(p.report.setsAdded, 1);
    assert.equal(p.deleteSets.length, 0); assert.equal(p.removeLs.length, 0);
  });
  await check('Tệp sao lưu kiểu cũ (một lớp) và tệp một bộ câu hỏi vẫn đọc được; tệp lạ báo lỗi dễ hiểu', async () => {
    const ctx = { userId: 'gv', schoolYearId: Y, gradeId: '4', classId: '4.1' };
    const old = XN.readFile(JSON.stringify({ version: 1, students: [{ name: 'An' }], scoreData: [], questionData: [] }), ctx);
    assert.equal(old.kind, 'old'); assert.ok(old.ls[wkey('4.1', 'gv')]);
    const one = XN.readFile(JSON.stringify({ format: 'HMV-question-set-v1', set: SET('x', 'X', '2026-12-01') }), ctx);
    assert.equal(one.kind, 'set'); assert.equal(one.questionSets.length, 1);
    assert.throws(() => XN.readFile('{"abc":1}', ctx), /không phải tệp dữ liệu/);
  });

  // ---------- Trên trình duyệt ----------
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    if (p.startsWith('/api/') || p === '/sw.js' || p === '/cau-hinh-dong-bo.json') { r.writeHead(404); return r.end('{}'); }
    fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type(p) }); r.end(e ? '' : d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(opts); const errors = [];
  const ready = page => page.waitForFunction(() => window.audioDB && window.HmvXuatNhap && document.getElementById('workspaceClass'), null, { timeout: 20000 });
  const fresh = async (width, seed, sets) => {
    const ctx = await browser.newContext({ viewport: { width: width || 1280, height: 900 }, acceptDownloads: true }); const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
    if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); } }, seed);
    await page.goto(url); await ready(page);
    if (sets) await page.evaluate(list => new Promise(ok => { const tx = audioDB.transaction('questionSets', 'readwrite'); list.forEach(s => tx.objectStore('questionSets').put(s)); tx.oncomplete = ok; }), sets);
    return { ctx, page };
  };
  const setIds = page => page.evaluate(() => new Promise(ok => { const r = audioDB.transaction('questionSets').objectStore('questionSets').getAllKeys(); r.onsuccess = () => ok(r.result.map(String).filter(id => !/^(mau|set)-/.test(id)).sort()); }));
  const demoCount = page => page.evaluate(() => new Promise(ok => { const r = audioDB.transaction('questionSets').objectStore('questionSets').getAllKeys(); r.onsuccess = () => ok(r.result.map(String).filter(id => /^mau-/.test(id)).length); }));
  const names = page => page.evaluate(() => students.map(s => s.name));
  const doExport = async page => {
    await page.click('#hmvDataTopBtn'); await page.waitForSelector('#hmvDataModal');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#xnExport')]);
    const file = fs.readFileSync(await dl.path(), 'utf8'); return { name: dl.suggestedFilename(), text: file };
  };
  const doImport = async (page, text, mode) => {
    if (!(await page.$('#hmvDataModal'))) { await page.evaluate(() => window.HmvXuatNhap.open()); await page.waitForSelector('#hmvDataModal'); }
    await page.setInputFiles('#xnFile', { name: 'du-lieu.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.waitForSelector('#xnPicked:not([hidden])');
    if (mode === 'replace') await page.check('#hmvDataModal input[value="replace"]');
    await page.click('#xnImport'); await page.waitForFunction(() => /Đã gộp|Đã thay|Chưa nhập/.test(document.getElementById('xnStatus').textContent), null, { timeout: 10000 });
    await page.waitForTimeout(400); return page.textContent('#xnStatus');
  };
  let exported = null;
  try {
    await check('Nút trên cùng đổi thành "Xuất / Nhập dữ liệu"; Cài đặt có thẻ mới, bỏ hai nút sao lưu một lớp kiểu cũ', async () => {
      const { ctx, page } = await fresh();
      assert.match(await page.textContent('#hmvDataTopBtn'), /Xuất \/ Nhập dữ liệu/);
      await page.evaluate(() => openView('settings')); await page.waitForTimeout(200);
      assert.ok(await page.isVisible('#hmvDataCard')); assert.ok(await page.isVisible('#hmvDataExportBtn')); assert.ok(await page.isVisible('#hmvDataImportBtn'));
      assert.equal(await page.$('#settings button[onclick="exportBackup()"]'), null);
      await page.click('#hmvDataExportBtn'); assert.ok(await page.isVisible('#xnExport'));
      await ctx.close();
    });
    await check('Máy tính: xuất một tệp gồm 2 lớp, 5 học sinh và bộ câu hỏi riêng (không kèm bộ mẫu)', async () => {
      const seed = { [wkey('4.1')]: ws('4.1', N41), [wkey('4.2')]: ws('4.2', N42), tk_active_workspace: JSON.stringify({ userId: 'local-device', schoolYearId: Y, gradeId: '4', classId: '4.1' }) };
      const { ctx, page } = await fresh(1280, seed, [SET('bo-toan', 'Toán tuần 14', '2026-12-10T00:00:00Z', 3)]);
      assert.deepEqual(await names(page), N41);
      const out = await doExport(page); exported = out.text;
      assert.match(out.name, /^HOC-MA-VUI-du-lieu-\d{4}-\d{2}-\d{2}_\d{2}h\d{2}\.json$/);
      const d = JSON.parse(out.text);
      assert.equal(d.format, 'hmv-toan-bo-du-lieu');
      assert.ok(d.localStorage[wkey('4.1')] && d.localStorage[wkey('4.2')]);
      assert.ok(d.questionSets.some(s => s.id === 'bo-toan')); assert.ok(!d.questionSets.some(s => /^mau-/.test(s.id)));
      assert.equal(d.summary.classes, 2); assert.equal(d.summary.students, 5); assert.equal(d.summary.sets, d.questionSets.length);
      assert.match(await page.textContent('#xnStatus'), /2 lớp · 5 học sinh · \d+ bộ câu hỏi/);
      await ctx.close();
    });
    await check('Điện thoại mới (tên mẫu, mã giáo viên khác): gộp → có đủ 2 lớp, bộ câu hỏi, tên mẫu bị thay; mở lại app vẫn còn', async () => {
      const seed = { tk_active_workspace: JSON.stringify({ userId: 'gv-dien-thoai', schoolYearId: Y, gradeId: '4', classId: '4.1' }) };
      const { ctx, page } = await fresh(390, seed);
      const uid = await page.evaluate(() => getCurrentClassContext().userId);
      assert.equal((await names(page)).length, 32);
      const st = await doImport(page, exported, 'merge');
      assert.match(st, /Đã gộp xong/);
      assert.deepEqual(await names(page), N41, 'lớp đang chọn hiện ngay danh sách mới');
      assert.deepEqual(await setIds(page), ['bo-toan']); assert.ok(await demoCount(page) > 0, 'bộ mẫu còn nguyên');
      const k42 = await page.evaluate(([y, u]) => localStorage.getItem('tk_workspace_' + encodeURIComponent(u) + '_' + encodeURIComponent(y) + '_4.2'), [Y, uid]);
      assert.deepEqual(JSON.parse(k42).students.map(s => s.name), N42);
      await page.reload(); await ready(page); assert.deepEqual(await names(page), N41);
      await ctx.close();
    });
    await check('Gộp vào máy đã có dữ liệu: giữ học sinh và bộ câu hỏi đang có, chỉ thêm cái mới', async () => {
      const seed = { [wkey('4.1')]: ws('4.1', ['Ngô Văn Cam', 'Lê Văn Tèo']), tk_active_workspace: JSON.stringify({ userId: 'local-device', schoolYearId: Y, gradeId: '4', classId: '4.1' }) };
      const { ctx, page } = await fresh(1280, seed, [SET('bo-rieng', 'Tiếng Việt', '2026-12-11T00:00:00Z')]);
      await doImport(page, exported, 'merge');
      assert.deepEqual(await names(page), ['Ngô Văn Cam', 'Lê Văn Tèo', 'Trần Thị Mít', 'Phạm Văn Bưởi']);
      assert.deepEqual(await setIds(page), ['bo-rieng', 'bo-toan']);
      await ctx.close();
    });
    await check('Thay thế: xóa lớp và bộ câu hỏi riêng đang có, dùng đúng dữ liệu trong tệp; Hoàn tác lấy lại như cũ', async () => {
      const seed = { [wkey('4.1')]: ws('4.1', ['Ngô Văn Cam']), [wkey('4.3')]: ws('4.3', ['Hồ Văn Lựu']), tk_active_workspace: JSON.stringify({ userId: 'local-device', schoolYearId: Y, gradeId: '4', classId: '4.1' }) };
      const { ctx, page } = await fresh(1280, seed, [SET('bo-rieng', 'Tiếng Việt', '2026-12-11T00:00:00Z')]);
            const st = await doImport(page, exported, 'replace'); assert.match(st, /Đã thay/);
      assert.deepEqual(await names(page), N41); assert.deepEqual(await setIds(page), ['bo-toan']); assert.ok(await demoCount(page) > 0, 'bộ mẫu còn');
      assert.equal(await page.evaluate(k => localStorage.getItem(k), wkey('4.3')), null);
      assert.ok(await page.isVisible('#xnUndo'));
      await page.click('#xnUndo'); await page.waitForFunction(() => /Đã hoàn tác/.test(document.getElementById('xnStatus').textContent));
      await page.waitForTimeout(400);
      assert.deepEqual(await names(page), ['Ngô Văn Cam']); assert.deepEqual(await setIds(page), ['bo-rieng']);
      assert.ok(await page.evaluate(k => localStorage.getItem(k), wkey('4.3')));
      await page.waitForSelector('#xnUndoRow', { state: 'hidden' });
      await ctx.close();
    });
    await check('Tệp "Tải file sao lưu" kiểu cũ nhập vào lớp đang chọn', async () => {
      const { ctx, page } = await fresh();
      await doImport(page, JSON.stringify({ version: 1, exportedAt: '2026-11-01T00:00:00Z', students: N42.map(n => ({ name: n, team: 1, score: 0, status: 'Có mặt' })), scoreData: [], questionData: [] }), 'merge');
      assert.deepEqual(await names(page), N42);
      await ctx.close();
    });
    await check('Điện thoại 390px: nút trên cùng và hộp Xuất / Nhập không tràn ngang', async () => {
      const { ctx, page } = await fresh(390);
      await page.evaluate(() => openView('questions')); await page.waitForSelector('#hmvDataKhoBtn', { state: 'visible' });
      await page.evaluate(() => openView('students')); assert.ok(await page.isVisible('#hmvDataStudentsBtn'));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 391, 'trang Lớp học tràn ngang');
      await page.click('#hmvDataStudentsBtn'); await page.waitForSelector('#hmvDataModal');
      const w = await page.evaluate(() => [document.querySelector('#hmvDataModal .xn-card').scrollWidth, document.querySelector('#hmvDataModal .xn-card').clientWidth, document.documentElement.scrollWidth]);
      assert.ok(w[0] <= w[1] + 1, 'hộp tràn: ' + w); assert.ok(w[2] <= 391, 'trang tràn: ' + w[2]);
      await page.screenshot({ path: path.join(__dirname, 'files', 'xuat-nhap-dien-thoai.png') }).catch(() => {});
      await ctx.close();
    });
    await check('không lỗi JavaScript', async () => { assert.deepEqual(errors, []); });
  } finally { await browser.close(); srv.close(); }
  console.log('\n' + pass + '/' + (pass + failed.length) + ' đạt'); process.exit(failed.length ? 1 : 0);
})();
