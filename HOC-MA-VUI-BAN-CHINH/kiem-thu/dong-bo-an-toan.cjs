'use strict';
// Đồng bộ an toàn 2.88 (25/12/2026): không ghi đè Kho, giữ bản sao, hỏi trước khi xóa, chọn chiều. Máy chủ giả trong bộ nhớ, cùng luật với
// supabase/migrations/20261205120000_hmv_dong_bo_qr.sql. Không gọi dịch vụ thật.
// Chạy: node HOC-MA-VUI-BAN-CHINH/kiem-thu/dong-bo-an-toan.cjs   (HMV_CHROME=/duong/dan/chrome nếu cần)
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
const M = require('../app/dong-bo.js');
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.json') ? 'application/json' : p.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
const vault = new Map(); let calls = 0;
(async () => {
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'); let p = decodeURIComponent(u.pathname);
    if (p === '/cau-hinh-dong-bo.json') { r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end(JSON.stringify({ supabaseUrl: 'http://127.0.0.1:' + srv.address().port, supabaseAnonKey: 'sb_publishable_gia_lap' })); }
    if (p.startsWith('/rest/v1/rpc/')) {
      let body = ''; q.on('data', d => body += d); q.on('end', () => {
        calls++; const a = JSON.parse(body || '{}'), name = p.slice(13); r.writeHead(200, { 'Content-Type': 'application/json' });
        if (q.headers.apikey !== 'sb_publishable_gia_lap') { r.writeHead(401); return r.end('{"message":"thiếu apikey"}'); }
        if (!/^[0-9a-f]{32}$/.test(a.p_id)) { r.writeHead(400); return r.end('{"message":"Mã kho không hợp lệ"}'); }
        const row = vault.get(a.p_id);
        if (name === 'hmv_dong_bo_doc') return r.end(JSON.stringify(row ? [{ rev: row.rev, du_lieu: row.rev === Number(a.p_rev) ? null : row.du_lieu, cap_nhat: new Date().toISOString() }] : []));
        if (name === 'hmv_dong_bo_ghi') {
          if (!String(a.p_du_lieu).startsWith('v1:')) { r.writeHead(400); return r.end('{"message":"Dữ liệu không hợp lệ"}'); }
          if (Number(a.p_rev) === 0) { if (row) return r.end('-1'); vault.set(a.p_id, { rev: 1, du_lieu: a.p_du_lieu }); return r.end('1'); }
          if (!row || row.rev !== Number(a.p_rev)) return r.end('-1');
          row.rev++; row.du_lieu = a.p_du_lieu; return r.end(String(row.rev));
        }
        r.writeHead(404); r.end('{}');
      }); return;
    }
    if (p === '/') p = '/index.html'; if (p.startsWith('/api/') || p === '/sw.js') { r.writeHead(404); return r.end('{}'); }
    fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type(p) }); r.end(e ? '' : d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(opts); const errors = [];
  const ready = page => page.waitForFunction(() => window.audioDB && window.HmvDongBo && document.getElementById('dongBoCard'), null, { timeout: 20000 });
  const mk = async (width) => { const ctx = await browser.newContext(width < 500 ? { viewport: { width, height: 900 }, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36' } : { viewport: { width, height: 900 } }); const page = await ctx.newPage(); page.on('pageerror', e => errors.push(width + ': ' + e.message)); page.on('dialog', d => d.accept()); return page; };
  const sets = page => page.evaluate(() => new Promise(res => { const r = audioDB.transaction('questionSets').objectStore('questionSets').getAll(); r.onsuccess = () => res(r.result.filter(s => !/^mau-/.test(s.id))); }));
  const names = page => page.evaluate(() => students.map(s => s.name));
  const add = (page, id, name, n = 3) => page.evaluate(([id, name, n]) => new Promise(res => { const s = { id, name, questions: Array.from({ length: n }, (_, i) => ({ id: id + i, kind: 'ABCD', text: name + ' câu ' + i, answers: ['1', '2', '3', '4'], correct: 0 })), updatedAt: new Date().toISOString() }; const tx = audioDB.transaction('questionSets', 'readwrite'); tx.objectStore('questionSets').put(s); tx.oncomplete = () => { questionBankLoad(); setTimeout(res, 150); }; }), [id, name, n]);
  const del = (page, id) => page.evaluate(id => new Promise(res => { const tx = audioDB.transaction('questionSets', 'readwrite'); tx.objectStore('questionSets').delete(id); tx.oncomplete = () => { questionBankLoad(); setTimeout(res, 150); }; }), id);
  const ids = async page => (await sets(page)).map(s => s.id), sync = page => page.evaluate(() => HmvDongBo.syncOnce('silent'));
  const kid = (page, name) => page.evaluate(n => { students = students.concat({ name: n, team: 1, score: 0, status: 'Có mặt' }); saveAll(); }, name);
  const start = async (w) => { const p = await mk(w); await p.goto(url); await ready(p); await p.waitForTimeout(900); return p; };
  const join = async (page, code, way) => { await page.goto('about:blank'); await page.goto(url + '#ghep=' + code); await ready(page); await page.click(`#dbModal [data-way="${way}"]`, { timeout: 15000 }); await page.waitForFunction(() => HmvDongBo.state() && HmvDongBo.state().last, null, { timeout: 15000 }); await page.waitForTimeout(400); await page.click('#dbModal [data-db="close"]'); };
  const make = page => page.evaluate(() => HmvDongBo.create().then(() => HmvDongBo.state().code));
  const pairOf = async way => { const pc = await start(1280), ph = await start(390); await add(pc, 'pc1', 'Bộ máy tính'); await add(ph, 'dt1', 'Bộ điện thoại'); await kid(pc, 'Nguyễn Máy Tính'); await kid(ph, 'Lê Điện Thoại'); const code = await make(pc); await join(ph, code, way); return { pc, ph, code }; };
  try {
    await Promise.all([
      check('điện thoại mở sẵn app ở tab cũ, sửa câu hỏi ở tab cũ → bộ vừa nhận không mất, máy tính không mất', async () => {
        const pc = await start(1280); await add(pc, 'gv1', 'GV1'); await add(pc, 'gv2', 'GV2'); const code = await make(pc);
        const old = await start(390), nw = await old.context().newPage(); nw.on('dialog', d => d.accept());
        await old.evaluate(() => { window.__giu = questionBankSets.slice(); window.__biet = typeof questionBankKnown === 'undefined' ? {} : Object.assign({}, questionBankKnown); });
        await join(nw, code, 'both');
        await old.waitForFunction(() => questionBankSets.some(s => s.id === 'gv1'), null, { timeout: 5000 });
        await old.evaluate(() => { questionBankSets = window.__giu; questionBankKnown = window.__biet; questionBankAdd(); }); await old.waitForTimeout(400); // giả tab cũ chưa kịp đọc lại
        const d = await ids(nw); assert.ok(d.includes('gv1') && d.includes('gv2'), 'điện thoại mất bộ: ' + d.join()); await sync(nw); await sync(pc); const l = await ids(pc); assert.ok(l.includes('gv1') && l.includes('gv2'), l.join());
        assert.equal((await sets(pc)).find(s => s.id === 'gv1').questions.length, 3);
      }),
      check('đồng bộ tất cả: câu hỏi và học sinh của cả hai máy đều còn', async () => {
        const { pc, ph } = await pairOf('both'); await sync(pc);
        for (const p of [pc, ph]) { const l = await ids(p), n = await names(p); assert.ok(l.includes('pc1') && l.includes('dt1'), l.join()); assert.ok(n.includes('Nguyễn Máy Tính') && n.includes('Lê Điện Thoại'), n.join()); }
      }),
      check('từ máy tính sang điện thoại: điện thoại giống máy tính, bản cũ lấy lại được', async () => {
        const { pc, ph } = await pairOf('pull'); let l = await ids(ph); assert.ok(l.includes('pc1') && !l.includes('dt1'), l.join());
        const n = await names(ph); assert.ok(n.includes('Nguyễn Máy Tính') && !n.includes('Lê Điện Thoại'));
        await sync(pc); assert.ok((await ids(pc)).includes('pc1'));
        await ph.evaluate(() => HmvDongBo.openModal('on')); await ph.click('#dbModal [data-db="old"]'); await ph.waitForTimeout(300); await ph.screenshot({ path: '/tmp/db-lay-lai.png' });
        await ph.locator('#dbModal [data-db="old-get"]').first().click(); await ph.waitForFunction(() => /Đã lấy lại/.test(document.querySelector('#dbModal [data-db-status]').textContent), null, { timeout: 5000 });
        await ph.waitForTimeout(500); l = await ids(ph); assert.ok(l.includes('dt1') && l.includes('pc1')); await sync(ph); await sync(pc); assert.ok((await ids(pc)).includes('dt1'));
      }),
      check('từ điện thoại sang máy tính: máy tính nhận bộ mới và hỏi trước khi bỏ bộ của mình; giữ lại thì điện thoại cũng có', async () => {
        const { pc, ph } = await pairOf('push'); assert.ok(!(await ids(ph)).includes('pc1')); await sync(pc);
        let l = await ids(pc); assert.ok(l.includes('pc1') && l.includes('dt1'), l.join());
        await sync(pc); await sync(ph); assert.ok(!(await ids(ph)).includes('pc1'), 'chưa quyết định thì không gửi ngược');
        await pc.click('#dbHeldBar [data-db="held"]'); await pc.waitForSelector('#dbModal [data-held="qs:pc1"]'); await pc.screenshot({ path: '/tmp/db-giu-lai.png' });
        await pc.reload(); await ready(pc); await pc.click('#dbHeldBar [data-db="held"]'); await pc.click('#dbModal [data-db="held-keep"]');
        await pc.waitForTimeout(1200); await sync(ph); assert.ok((await ids(ph)).includes('pc1')); assert.equal(await pc.locator('#dbHeldBar').count(), 0);
      }),
      check('xóa theo máy kia: chỉ xóa mục đánh dấu, có bản sao để lấy lại', async () => {
        const { pc, ph } = await pairOf('both'); await add(pc, 'pc2', 'Bộ hai'); await sync(pc); await sync(ph); await del(pc, 'pc1'); await del(pc, 'pc2'); await sync(pc); await sync(ph);
        await ph.click('#dbHeldBar [data-db="held"]'); await ph.check('#dbModal [data-held="qs:pc1"]'); await ph.screenshot({ path: '/tmp/db-giu-lai-dt.png' }); await ph.click('#dbModal [data-db="held-drop"]'); await ph.waitForTimeout(1200);
        let l = await ids(ph); assert.ok(!l.includes('pc1') && l.includes('pc2'), l.join()); await sync(pc); assert.ok((await ids(pc)).includes('pc2'));
        const s = await ph.evaluate(() => HmvDongBo.snapList()); assert.equal(s[0].kind, 'xoa'); await ph.evaluate(id => HmvDongBo.restoreSnap(id), s[0].id); assert.ok((await ids(ph)).includes('pc1'));
      }),
      check('hai máy cùng sửa một bộ → giữ cả hai bản, chạy lại không nhân đôi', async () => {
        const { pc, ph } = await pairOf('both'); await sync(pc); await add(pc, 'pc1', 'Bộ máy tính', 5); await add(ph, 'pc1', 'Bộ máy tính', 7);
        await sync(pc); await sync(ph); await sync(pc); await sync(ph); await sync(pc);
        for (const p of [pc, ph]) { const n = (await sets(p)).filter(s => /^pc1/.test(s.id)).map(s => s.questions.length).sort(); assert.deepEqual(n, [5, 7]); }
      }),
      check('gửi lên bị lỗi mạng → lần sau gửi lại, không bị bỏ quên', async () => {
        const { pc, ph } = await pairOf('both'); await sync(pc); await add(ph, 'moi', 'Bộ mới');
        await ph.route('**/hmv_dong_bo_ghi', r => r.abort()); assert.equal(await sync(ph), false); await ph.unroute('**/hmv_dong_bo_ghi');
        assert.equal(await sync(ph), true); await sync(pc); assert.ok((await ids(pc)).includes('moi'));
      }),
      check('không cất được bản sao → không đồng bộ, dữ liệu giữ nguyên', async () => {
        const pc = await start(1280), ph = await start(390); await add(pc, 'pc1', 'A'); await add(ph, 'dt1', 'B'); const code = await make(pc);
        await ph.evaluate(() => { const o = indexedDB.open.bind(indexedDB); indexedDB.open = (n, v) => { if (n === 'hmv-dong-bo-ban-sao') throw Error('đầy'); return o(n, v); }; });
        const e = await ph.evaluate(c => HmvDongBo.pairMode(c, 'pull').then(() => '', e => e.message), code); assert.match(e, /bản sao/); assert.ok((await ids(ph)).includes('dt1')); assert.equal(await ph.evaluate(() => HmvDongBo.state()), null);
      }),
      check('bộ mẫu thầy cô đã soạn thêm câu: máy kia dọn bộ mẫu thì câu soạn thêm vẫn còn', async () => {
        const pc = await start(1280);
        const id = await pc.evaluate(() => { const s = questionBankSets.find(x => /^mau-/.test(x.id)); s.questions.push({ id: 'x', kind: 'ABCD', text: 'Câu cô soạn thêm', answers: ['1', '2', '3', '4'], correct: 0 }); questionBankSaveAll(); return s.id; });
        await pc.evaluate(id => { localStorage.setItem('hmv_mau_da_xoa', JSON.stringify(questionBankSets.filter(s => /^mau-/.test(s.id)).map(s => s.id))); return hmvKho.syncHidden(); }, id); await pc.waitForTimeout(400);
        const own = await sets(pc); assert.equal(own.filter(s => /^set-tu-mau-/.test(s.id)).length, 1); assert.ok(JSON.stringify(own).includes('Câu cô soạn thêm'));
      }),
      check('màn chọn chiều vừa màn hình điện thoại và máy tính', async () => {
        const pc = await start(1280), ph = await start(390); await add(pc, 'pc1', 'A'); const code = await make(pc);
        for (const [p, f] of [[ph, 'dt'], [await start(1280), 'pc']]) { await p.goto('about:blank'); await p.goto(url + '#ghep=' + code); await ready(p); await p.waitForSelector('#dbModal [data-way="push"]', { timeout: 15000 }); if (f === 'dt') { assert.match(await p.locator('[data-way="pull"]').textContent(), /Từ máy tính sang điện thoại/); assert.match(await p.locator('[data-way="push"]').textContent(), /Từ điện thoại sang máy tính/); } await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/db-chon-chieu-${f}.png` }); const b = await p.locator('#dbModal .db-box').evaluate(e => [e.scrollWidth, e.clientWidth]); assert.ok(b[0] <= b[1] + 1, b.join()); }
      }),
    ]);
    await check('không lỗi JavaScript', async () => assert.deepEqual(errors, []));
  } finally { await browser.close(); srv.close(); }
  console.log(`\n${pass}/${pass + failed.length} đạt`); if (failed.length) process.exit(1);
})();
