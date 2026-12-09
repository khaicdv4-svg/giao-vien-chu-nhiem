'use strict';
// Bản 2.73: danh sách học sinh lưu riêng từng lớp (không mất khi mở lại app) và chọn được 5–6 nhóm/đội.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/luu-lop-6-nhom.cjs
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
  try {
    await check('Thêm danh sách cho 2 lớp rồi mở lại app: mỗi lớp còn đúng danh sách của mình', async () => {
      const { ctx, page } = await fresh();
      await pick(page, '4', '4.2'); await page.evaluate(() => importStudentNames('Lê Văn An\nTrần Thị Bình'));
      await pick(page, '4', '4.3'); await page.evaluate(() => importStudentNames('Phạm Chí\nĐỗ Dung\nNgô Én'));
      await reload(page);
      assert.deepEqual(await names(page), ['Phạm Chí', 'Đỗ Dung', 'Ngô Én']);
      await pick(page, '4', '4.2'); assert.deepEqual(await names(page), ['Lê Văn An', 'Trần Thị Bình']);
      assert.ok(await page.evaluate(k => !!localStorage.getItem(k), wkey('4.2')), 'phải có khóa lưu riêng của lớp 4.2');
      await ctx.close();
    });
    await check('Dữ liệu cũ chỉ nằm trong tk_students → tự chuyển vào lớp đang chọn, có bản sao lưu', async () => {
      const { ctx, page } = await fresh(1280, { tk_students: JSON.stringify([{ name: 'Học Sinh Cũ', team: 1, score: 0, status: 'Có mặt' }]), tk_active_workspace: JSON.stringify({ userId: 'local-device', schoolYearId: '2026–2027', gradeId: '4', classId: '4.5' }) });
      assert.deepEqual(await names(page), ['Học Sinh Cũ']);
      const st = await page.evaluate(k => ({ ws: JSON.parse(localStorage.getItem(k) || 'null'), bk: Object.keys(localStorage).filter(x => x.startsWith('tk_migration_backup_')).length, old: localStorage.getItem('tk_students') }), wkey('4.5'));
      assert.deepEqual(st.ws.students.map(s => s.name), ['Học Sinh Cũ']); assert.equal(st.bk, 1); assert.ok(st.old, 'không xóa khóa cũ tk_students');
      await reload(page); assert.deepEqual(await names(page), ['Học Sinh Cũ']);
      await ctx.close();
    });
    await check('tk_students trùng danh sách đã có ở lớp khác (nhận qua đồng bộ) → không chép nhầm sang lớp đang chọn', async () => {
      const list = [{ name: 'Bạn Đồng Bộ', team: 1, score: 0, status: 'Có mặt' }];
      const { ctx, page } = await fresh(1280, { tk_students: JSON.stringify(list), [wkey('4.4')]: ws('4.4', ['Bạn Đồng Bộ']), tk_active_workspace: JSON.stringify({ userId: 'local-device', schoolYearId: '2026–2027', gradeId: '4', classId: '4.1' }) });
      assert.deepEqual(await names(page), []);
      assert.equal(await page.evaluate(k => localStorage.getItem(k), wkey('4.1')), null);
      await pick(page, '4', '4.4'); assert.deepEqual(await names(page), ['Bạn Đồng Bộ']);
      await ctx.close();
    });
    await check('Lớp lưu dưới mã tài khoản khác (đổi Hồ sơ hoặc máy khác gửi sang) vẫn hiện đúng danh sách', async () => {
      const { ctx, page } = await fresh(1280, { [wkey('4.2', 'gv-abc')]: ws('4.2', ['Bạn Máy Khác'], 'gv-abc'), tk_active_workspace: JSON.stringify({ userId: 'local-device', schoolYearId: '2026–2027', gradeId: '4', classId: '4.2' }) });
      assert.deepEqual(await names(page), ['Bạn Máy Khác']);
      await page.evaluate(() => importStudentNames('Bạn Mới')); await reload(page);
      assert.deepEqual(await names(page), ['Bạn Máy Khác', 'Bạn Mới']);
      await ctx.close();
    });
    await check('Đồng bộ đưa danh sách lớp đang mở tới → màn hình đổi ngay', async () => {
      const { ctx, page } = await fresh();
      await pick(page, '4', '4.6');
      await page.evaluate(k => { localStorage.setItem(k, JSON.stringify({ userId: 'local-device', schoolYearId: '2026–2027', gradeId: '4', classId: '4.6', students: [{ name: 'Bạn Từ Điện Thoại', team: 1, score: 0, status: 'Có mặt' }], scores: [], questions: [], updatedAt: new Date().toISOString() })); window.hmvReloadWorkspace(); }, wkey('4.6'));
      assert.deepEqual(await names(page), ['Bạn Từ Điện Thoại']);
      await ctx.close();
    });
    await check('Chia nhóm có 5 và 6 nhóm; chọn 6 nhóm ra 6 ô', async () => {
      const { ctx, page } = await fresh();
      await page.evaluate(() => openView('groups'));
      assert.deepEqual(await page.$$eval('#groupCount option', o => o.map(x => x.value)), ['2', '3', '4', '5', '6']);
      assert.equal(await page.inputValue('#groupCount'), '4');
      await page.selectOption('#groupCount', '6'); await page.evaluate(() => makeGroups());
      assert.equal(await page.locator('#groupsGrid .group').count(), 6);
      await page.evaluate(() => openView('students'));
      assert.equal(await page.locator('#studentRows tr:first-child select option').count(), 6);
      await ctx.close();
    });
    const old4 = JSON.stringify({ teams: 4, names: ['A', 'B', 'C', 'D'], colors: ['#111111', '#222222', '#333333', '#444444'], icons: ['1', '2', '3', '4'], keys: ['q', 'p', 'z', 'm'] });
    for (const [label, start, n, sel] of [['Ai nhanh hơn', 'buzzStart', 'buzzMatch', '.buzz-team'], ['Đường đua', 'raceStart', 'raceMatch', '.race-lane'], ['Hộp quà', 'giftStart', 'giftMatch', '.gift-score'], ['Lật mảnh ghép', 'flipStart', 'flipMatch', '.flip-score']]) {
      await check(label + ': thiết lập cũ 4 đội vẫn đọc được; chọn 6 đội chơi được với 6 đội', async () => {
        const { ctx, page } = await fresh(1280);
        await page.evaluate(() => openView('games'));
        const r = await page.evaluate(async ([start, n]) => {
          const typeOf = { buzzStart: 'buzzer', raceStart: 'race', giftStart: 'gift', flipStart: 'tiles' }[start];
          gameSetup(typeOf);
          await new Promise(r => setTimeout(r, 300));
          const selId = { buzzStart: 'buzzTeams', raceStart: 'raceTeams', giftStart: 'giftTeams', flipStart: 'flipTeams' }[start];
          const s = document.getElementById(selId); if (!s) return { err: 'không thấy ô Số đội ' + selId };
          const opts = Array.from(s.options).map(o => o.value);
          if (start === 'giftStart') { const m = document.getElementById('giftMode'); if (m) m.value = 'teams'; }
          s.value = '6'; s.dispatchEvent(new Event('change', { bubbles: true }));
          window[start.replace('Start', 'SaveSettings')](); await new Promise(r => setTimeout(r, 200));
          window[start](); await new Promise(r => setTimeout(r, 500));
          return { opts, inputs: document.querySelectorAll('[id^="' + selId.replace('Teams', 'Name') + '"]').length };
        }, [start, n]);
        assert.ok(!r.err, r.err); assert.deepEqual(r.opts.slice(-2), ['5', '6']);
        await page.waitForTimeout(400);
        const cnt = await page.locator('#games ' + sel).count();
        assert.equal(cnt, 6, 'số ô đội trên màn chơi: ' + cnt);
        await ctx.close();
      });
    }
    await check('Thiết lập cũ chỉ lưu 4 đội → đội 5, 6 có sẵn tên, màu, phím', async () => {
      const seed = {}; ['tk_buzzer_settings', 'tk_race_settings', 'tk_gift_settings', 'tk_tiles_settings'].forEach(k => { seed[k] = old4; });
      const t = await fresh(1280, seed);
      await t.page.evaluate(() => openView('games'));
      const out = await t.page.evaluate(() => { const r = {}; [['buzzer', 'buzzName'], ['race', 'raceName'], ['gift', 'giftName'], ['tiles', 'flipName']].forEach(([g, id]) => { gameSetup(g); const a = document.getElementById(id + '0'), e = document.getElementById(id + '5'), c = document.getElementById(id.replace('Name', 'Color') + '5'); r[g] = [a && a.value, e && e.value, c && c.value]; }); return r; });
      Object.entries(out).forEach(([g, v]) => { assert.ok(v[1] && v[2] && /^#[0-9a-f]{6}$/i.test(v[2]), g + ': đội 6 thiếu tên/màu ' + JSON.stringify(v)); });
      assert.equal(out.buzzer[0], 'A', 'giữ tên đội cũ'); await t.ctx.close();
    });
    await check('Điện thoại 390px: Chia nhóm 6 nhóm không tràn ngang', async () => {
      const { ctx, page } = await fresh(390);
      await page.evaluate(() => openView('groups')); await page.selectOption('#groupCount', '6'); await page.evaluate(() => makeGroups());
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 2, 'tràn ' + over + 'px'); await ctx.close();
    });
    await check('không lỗi JavaScript', async () => { assert.deepEqual(errors, []); });
  } finally { await browser.close(); srv.close(); }
  console.log('\n' + pass + '/' + (pass + failed.length) + ' đạt'); process.exit(failed.length ? 1 : 0);
})();
