'use strict';
// Bản 2.78: nút "💾 Lưu danh sách" ở trang Lớp học; danh sách lưu theo lớp và các trò chơi dùng được tên học sinh.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/luu-danh-sach.cjs
// Máy chủ tĩnh tại chỗ, không gọi dịch vụ thật. Dữ liệu học sinh là tên giả.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.json') ? 'application/json' : 'application/octet-stream';
(async () => {
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    if (p.startsWith('/api/') || p === '/sw.js' || p === '/cau-hinh-dong-bo.json') { r.writeHead(404); return r.end('{}'); }
    fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type(p) }); r.end(e ? '' : d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(opts); const errors = [];
  const fresh = async (width, seed) => {
    const ctx = await browser.newContext({ viewport: { width: width || 1280, height: 900 } }); const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
    if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); } }, seed);
    await page.goto(url); await page.waitForFunction(() => window.audioDB && typeof window.saveAll === 'function' && document.getElementById('workspaceClass'), null, { timeout: 20000 });
    return { ctx, page };
  };
  const reload = async page => { await page.reload(); await page.waitForFunction(() => window.audioDB && document.getElementById('workspaceClass'), null, { timeout: 20000 }); };
  const names = page => page.evaluate(() => students.map(s => s.name));
  const pick = async (page, grade, cls) => { await page.selectOption('#workspaceGrade', grade); await page.selectOption('#workspaceClass', cls); await page.waitForTimeout(150); };
  const ws = (cls, list, user) => JSON.stringify({ userId: user || 'local-device', schoolYearId: '2026–2027', gradeId: cls.split('.')[0], classId: cls, students: list.map((n, i) => ({ name: n, team: (i % 4) + 1, score: 0, status: 'Có mặt' })), scores: [], questions: [], updatedAt: '2026-12-01T00:00:00.000Z' });
  const wkey = (cls, user) => 'tk_workspace_' + encodeURIComponent(user || 'local-device') + '_' + encodeURIComponent('2026–2027') + '_' + encodeURIComponent(cls);
  const N3 = ['Lê Văn Tèo', 'Trần Thị Mít', 'Phạm Văn Bưởi'];
  const saveVia = async (page, text) => { await page.evaluate(() => openView('students')); if (text != null) await page.fill('#studentPaste', text); await page.click('#studentSaveBtn'); await page.waitForTimeout(250); };
  try {
    await check('Trang Lớp học có nút "💾 Lưu danh sách" và lời nhắc khi lớp chỉ có tên mẫu', async () => {
      const { ctx, page } = await fresh(); await page.evaluate(() => openView('students'));
      assert.ok(await page.isVisible('#studentSaveBtn'));
      assert.equal(await page.evaluate(() => students.length), 32);
      assert.ok(await page.isVisible('#studentDemoNote'), 'phải nhắc đang là tên mẫu');
      assert.ok(!/\\n/.test(await page.getAttribute('#studentPaste', 'placeholder')), 'chữ gợi ý không còn hiện \\n');
      await ctx.close();
    });
    await check('Máy mới: dán 3 tên, bấm Lưu → thay hết tên mẫu, báo đã lưu, mở lại app vẫn còn', async () => {
      const { ctx, page } = await fresh();
      await saveVia(page, N3.join('\n'));
      assert.deepEqual(await names(page), N3);
      assert.match(await page.textContent('#studentSaveStatus'), /Đã lưu 3 học sinh của Lớp 4\.1/);
      assert.equal(await page.inputValue('#studentPaste'), '');
      assert.ok(await page.isHidden('#studentDemoNote'));
      const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).students.map(s => s.name), wkey('4.1'));
      assert.deepEqual(stored, N3);
      await reload(page); assert.deepEqual(await names(page), N3);
      await ctx.close();
    });
    await check('Sau khi lưu, Vòng quay, Chia nhóm, Điểm danh, Trang chủ, Chế độ giấy dùng đúng danh sách (không cần mở lại app)', async () => {
      const { ctx, page } = await fresh();
      await saveVia(page, N3.join('\n'));
      await page.evaluate(() => openView('picker')); await page.waitForTimeout(400);
      const pool = await page.evaluate(() => pickerPeoplePool().map(p => p.name || p));
      assert.deepEqual(pool.map(String).sort(), [...N3].sort(), 'vòng quay: ' + JSON.stringify(pool));
      await page.evaluate(() => openView('groups')); await page.evaluate(() => makeGroups());
      const g = await page.textContent('#groupsGrid'); N3.forEach(n => assert.ok(g.includes(n), 'chia nhóm thiếu ' + n)); assert.ok(!g.includes('Học sinh 32'));
      await page.evaluate(() => openView('attendance'));
      const a = await page.textContent('#attendance'); N3.forEach(n => assert.ok(a.includes(n), 'điểm danh thiếu ' + n));
      assert.equal((await page.textContent('#statStudents')).trim(), '3');
      const paper = await page.evaluate(() => { const l = Array.isArray(window.students) ? window.students : students; return l.map(s => s.name); });
      assert.deepEqual(paper, N3);
      await ctx.close();
    });
    await check('Lớp đã có danh sách thật: dán thêm rồi Lưu → nối thêm, bỏ tên trùng', async () => {
      const { ctx, page } = await fresh();
      await saveVia(page, N3.join('\n'));
      await saveVia(page, 'Trần Thị Mít\nNgô Thị Na');
      assert.deepEqual(await names(page), [...N3, 'Ngô Thị Na']);
      await ctx.close();
    });
    await check('Bấm Lưu khi ô dán trống → lưu danh sách đang có (sau khi sửa tổ)', async () => {
      const { ctx, page } = await fresh();
      await saveVia(page, N3.join('\n'));
      await page.evaluate(() => { students[0].team = 3; });
      await saveVia(page, null);
      assert.match(await page.textContent('#studentSaveStatus'), /Đã lưu 3 học sinh/);
      await reload(page); assert.equal(await page.evaluate(() => students[0].team), 3);
      await ctx.close();
    });
    await check('Mỗi lớp lưu riêng: lưu 4.2 và 4.3, đổi qua lại đúng danh sách', async () => {
      const { ctx, page } = await fresh();
      await pick(page, '4', '4.2'); await saveVia(page, 'An\nBình');
      await pick(page, '4', '4.3'); await saveVia(page, 'Chi\nDũng\nÉn');
      await reload(page); assert.deepEqual(await names(page), ['Chi', 'Dũng', 'Én']);
      await pick(page, '4', '4.2'); assert.deepEqual(await names(page), ['An', 'Bình']);
      await ctx.close();
    });
    await check('Nút "Thêm từ nội dung dán" cũng thay tên mẫu (không nối sau 32 tên mẫu)', async () => {
      const { ctx, page } = await fresh(); await page.evaluate(() => openView('students'));
      await page.fill('#studentPaste', N3.join('\n')); await page.click('text=Thêm từ nội dung dán'); await page.waitForTimeout(200);
      assert.deepEqual(await names(page), N3);
      await ctx.close();
    });
    await check('Ô dán chỉ có tiêu đề → báo chưa đọc được tên, không xóa tên đang có', async () => {
      const { ctx, page } = await fresh();
      await saveVia(page, 'Họ và tên');
      assert.equal(await page.evaluate(() => students.length), 32);
      assert.match(await page.textContent('#studentSaveStatus'), /Chưa đọc được tên/);
      await ctx.close();
    });
    await check('Danh sách cũ đã lưu (bản 2.73) mở lên vẫn đúng, không bị coi là tên mẫu', async () => {
      const { ctx, page } = await fresh(1280, { [wkey('4.1')]: ws('4.1', ['Bạn Cũ A', 'Bạn Cũ B']), tk_active_workspace: JSON.stringify({ userId: 'local-device', schoolYearId: '2026–2027', gradeId: '4', classId: '4.1' }) });
      await page.evaluate(() => openView('students'));
      assert.deepEqual(await names(page), ['Bạn Cũ A', 'Bạn Cũ B']); assert.ok(await page.isHidden('#studentDemoNote'));
      await ctx.close();
    });
    await check('Điện thoại 390px: nút Lưu thấy rõ, không tràn ngang', async () => {
      const { ctx, page } = await fresh(390); await page.evaluate(() => openView('students'));
      assert.ok(await page.isVisible('#studentSaveBtn'));
      await page.screenshot({ path: '/tmp/kt/luu-390.png' });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 2, 'tràn ' + over + 'px'); await ctx.close();
    });
    await check('không lỗi JavaScript', async () => { assert.deepEqual(errors, []); });
  } finally { await browser.close(); srv.close(); }
  console.log('\n' + pass + '/' + (pass + failed.length) + ' đạt'); process.exit(failed.length ? 1 : 0);
})();
