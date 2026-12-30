'use strict';
// Đăng nhập Gmail để đồng bộ 2.90 (30/12/2026). Máy chủ giả: Google, Supabase Auth (PKCE), bảng hmv_tai_khoan, hai hàm đồng bộ.
// Không gọi dịch vụ thật. Chạy: node HOC-MA-VUI-BAN-CHINH/kiem-thu/dang-nhap-gmail.cjs   (HMV_CHROME=/duong/dan/chrome nếu cần)
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + (e.stack || e.message).slice(0, 700)); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.json') ? 'application/json' : p.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
const vault = new Map(), codes = new Map(), tokens = new Map(), accounts = new Map(); let logouts = 0;
(async () => {
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), base = 'http://127.0.0.1:' + srv.address().port; let p = decodeURIComponent(u.pathname);
    const json = (s, o) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(o === undefined ? '' : JSON.stringify(o)); };
    if (p === '/cau-hinh-dong-bo.json') return json(200, { supabaseUrl: base, supabaseAnonKey: 'sb_publishable_gia_lap' });
    if (p === '/auth/v1/settings') return json(200, { external: { google: !q.headers['x-tat-google'] } });
    if (p === '/auth/v1/authorize') {
      const back = new URL(u.searchParams.get('redirect_to')); assert.equal(u.searchParams.get('code_challenge_method'), 's256');
      if (q.headers['x-huy']) back.searchParams.set('error', 'access_denied');
      else { const c = crypto.randomUUID(); codes.set(c, { ch: u.searchParams.get('code_challenge'), email: q.headers['x-gmail'] }); back.searchParams.set('code', c); }
      r.writeHead(302, { Location: back.href }); return r.end();
    }
    if (p.startsWith('/auth/') || p.startsWith('/rest/')) {
      let body = ''; q.on('data', d => body += d); q.on('end', () => {
        const a = JSON.parse(body || '{}'), who = tokens.get(String(q.headers.authorization || '').slice(7));
        if (p === '/auth/v1/token') { const c = codes.get(a.auth_code); codes.delete(a.auth_code); if (!c || crypto.createHash('sha256').update(a.code_verifier).digest('base64url') !== c.ch) return json(400, {}); const t = crypto.randomUUID(); tokens.set(t, c.email); return json(200, { access_token: t, user: { email: c.email } }); }
        if (p === '/auth/v1/logout') { if (who) { logouts++; tokens.delete(q.headers.authorization.slice(7)); } return json(who ? 204 : 401); }
        if (p === '/rest/v1/hmv_tai_khoan') { if (!who) return json(401, {}); if (q.method === 'POST') { assert.match(a.ma_kho, /^[A-Z2-7]{26}$/); if (!accounts.has(who)) accounts.set(who, a.ma_kho); return json(201); } return json(200, accounts.has(who) ? [{ ma_kho: accounts.get(who) }] : []); }
        const row = vault.get(a.p_id);
        if (p.endsWith('hmv_dong_bo_doc')) return json(200, row ? [{ rev: row.rev, du_lieu: row.rev === Number(a.p_rev) ? null : row.du_lieu }] : []);
        if (p.endsWith('hmv_dong_bo_ghi')) { if (Number(a.p_rev) === 0) { if (row) return json(200, -1); vault.set(a.p_id, { rev: 1, du_lieu: a.p_du_lieu }); return json(200, 1); } if (!row || row.rev !== Number(a.p_rev)) return json(200, -1); row.rev++; row.du_lieu = a.p_du_lieu; return json(200, row.rev); }
        json(404, {});
      }); return;
    }
    if (p === '/') p = '/index.html'; if (p.startsWith('/api/') || p === '/sw.js') return json(404, {});
    fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': type(p) }); r.end(e ? '' : d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(opts); const errors = [];
  const ready = async page => { await page.waitForFunction(() => window.audioDB && window.HmvDongBo && HmvDongBo.taiKhoan && document.getElementById('dongBoCard') && questionBankSets.length > 5, null, { timeout: 20000 }); await page.waitForTimeout(700); };
  const start = async (width = 1280) => { const ctx = await browser.newContext({ viewport: { width, height: 860 } }); const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept()); await page.goto(url); await ready(page); return page; };
  const all = page => page.evaluate(() => new Promise(res => { const r = audioDB.transaction('questionSets').objectStore('questionSets').getAll(); r.onsuccess = () => res(r.result); }));
  const ids = async page => (await all(page)).map(s => s.id).filter(i => !/^mau-|^set-\d/.test(i)); // bỏ bộ mẫu và bộ 'Câu hỏi hiện tại' app tự tạo ở máy mới
  const names = page => page.evaluate(() => students.map(s => s.name));
  const add = (page, id) => page.evaluate(id => new Promise(res => { const tx = audioDB.transaction('questionSets', 'readwrite'); tx.objectStore('questionSets').put({ id, name: 'Bộ ' + id, questions: [{ id: id + 1, kind: 'ABCD', text: 'Câu ' + id, answers: ['1', '2', '3', '4'], correct: 0 }], updatedAt: new Date().toISOString() }); tx.oncomplete = () => { questionBankLoad(); setTimeout(res, 150); }; }), id);
  const kid = (page, name) => page.evaluate(n => { students = [{ name: n, team: 1, score: 0, status: 'Có mặt' }]; saveAll(); }, name);
  const sync = page => page.evaluate(() => HmvDongBo.syncOnce('silent'));
  const st = page => page.evaluate(() => HmvDongBo.state());
  const login = async (page, email, extra) => { await page.context().setExtraHTTPHeaders(Object.assign({ 'x-gmail': email }, extra)); await page.evaluate(() => HmvDongBo.openModal()); await page.click('#dbModal [data-db="tk-in"]'); };
  const reloadBy = async (page, sel) => { await Promise.all([page.waitForEvent('load', { timeout: 15000 }), page.click(sel)]); await ready(page); };
  const first = async (email, id, name) => { const p = await start(); await add(p, id); await kid(p, name); await login(p, email); await p.click('#dbModal [data-db="tk-up"]', { timeout: 15000 }); await p.waitForFunction(() => HmvDongBo.state() && HmvDongBo.state().acct, null, { timeout: 15000 }); await sync(p); return p; };
  const shared = async (page, email) => { await login(page, email); await page.waitForSelector('#dbModal [data-db="tk-shared"]', { timeout: 15000 }); await reloadBy(page, '#dbModal [data-db="tk-shared"]'); };
  const out = async page => { await page.evaluate(() => HmvDongBo.openModal('on')); await reloadBy(page, '#dbModal [data-db="tk-out"]'); };
  const dump = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(tk_workspace_|tk_classmeta_|tk_active_workspace)|^(tk_students|hmv_mau_da_xoa|hmv_dong_bo)$/.test(k)) o[k] = localStorage.getItem(k).replace(/"updatedAt":"[^"]*"}$/, '}'); /* app ghi lại giờ lưu mỗi lần mở */ } return o; });
  try {
    await Promise.all([
      check('lần đầu đưa dữ liệu lên, điện thoại đăng nhập cùng Gmail là có; địa chỉ trang sạch, không cất token', async () => {
        const pc = await first('a@gmail.com', 'a1', 'Nguyễn A'), ph = await start(390);
        await ph.evaluate(() => HmvDongBo.openModal()); await ph.waitForTimeout(200); await ph.screenshot({ path: '/tmp/gm-dt-1.png' });
        await login(ph, 'a@gmail.com'); await ph.waitForSelector('#dbModal [data-db="tk-mine"]', { timeout: 15000 }); await ph.waitForTimeout(200); await ph.screenshot({ path: '/tmp/gm-dt-2.png' });
        const w = await ph.locator('#dbModal .db-box').evaluate(e => [e.scrollWidth, e.clientWidth]); assert.ok(w[0] <= w[1] + 1, w.join());
        assert.ok(!/code=/.test(ph.url())); await ph.click('#dbModal [data-db="tk-mine"]'); await ph.click('#dbModal [data-way="both"]');
        await ph.waitForFunction(() => HmvDongBo.state() && HmvDongBo.state().acct, null, { timeout: 15000 });
        assert.ok((await ids(ph)).includes('a1')); assert.ok((await names(ph)).includes('Nguyễn A')); assert.equal((await st(ph)).acct.email, 'a@gmail.com');
        await add(ph, 'a2'); await sync(ph); await sync(pc); assert.ok((await ids(pc)).includes('a2'));
        const ls = await ph.evaluate(() => JSON.stringify(localStorage)); for (const t of tokens.keys()) assert.ok(!ls.includes(t)); assert.ok(logouts >= 2);
        await ph.reload(); await ready(ph); assert.equal((await st(ph)).acct.email, 'a@gmail.com');
      }),
      check('máy dùng chung: hai cô dùng lần lượt, không lẫn dữ liệu; đăng xuất trả máy về đúng như cũ', async () => {
        const b = await first('b@gmail.com', 'b1', 'Trần B'), c = await first('c@gmail.com', 'c1', 'Lê C'), man = await start();
        await add(man, 'may1'); await kid(man, 'Học sinh của máy');
        await man.evaluate(() => { const s = questionBankSets.find(x => /^mau-/.test(x.id)); s.questions.push({ id: 'x', text: 'Câu riêng của máy', answers: ['1', '2'], correct: 0 }); questionBankSaveAll(); }); await man.waitForTimeout(300);
        for (let i = 0; i < 2; i++) { await man.reload(); await ready(man); } // app tự thêm mã học sinh khi mở lại, lấy mốc sau lúc đó
        const truoc = await dump(man), khoTruoc = (await all(man)).map(s => JSON.stringify(s)).sort();
        await shared(man, 'b@gmail.com'); assert.deepEqual(await ids(man), ['b1']); assert.deepEqual(await names(man), ['Trần B']);
        assert.ok(!JSON.stringify(await all(man)).includes('Câu riêng của máy')); await man.waitForTimeout(3200); await man.screenshot({ path: '/tmp/gm-chung.png' }); assert.equal(await man.locator('#tkBar').count(), 1);
        await add(man, 'b2'); await man.evaluate(() => { const s = questionBankSets.find(x => /^mau-/.test(x.id)); s.questions.push({ id: 'y', text: 'Câu cô B thêm vào bộ mẫu', answers: ['1', '2'], correct: 0 }); questionBankSaveAll(); }); await man.waitForTimeout(200);
        await out(man); assert.deepEqual(await dump(man), truoc); assert.deepEqual((await all(man)).map(s => JSON.stringify(s)).sort(), khoTruoc);
        await shared(man, 'c@gmail.com'); assert.deepEqual(await ids(man), ['c1']); assert.deepEqual(await names(man), ['Lê C']); assert.equal((await man.evaluate(() => HmvDongBo.snapList())).length, 0); await out(man);
        await sync(b); await sync(c); const kb = JSON.stringify(await all(b)); assert.ok(kb.includes('"b2"') && kb.includes('Câu cô B thêm vào bộ mẫu')); assert.ok(!kb.includes('may1') && !kb.includes('Câu riêng của máy')); assert.deepEqual(await ids(c), ['c1']); assert.deepEqual(await names(c), ['Lê C']);
        assert.equal((await man.evaluate(() => indexedDB.databases())).some(d => d.name === 'hmv-may-dung-chung'), true); assert.equal(await man.evaluate(() => localStorage.getItem('hmv_dung_chung')), null);
      }),
      check('máy dùng chung mất mạng: không đăng xuất, không mất phần vừa làm; có mạng thì được', async () => {
        const d = await first('d@gmail.com', 'd1', 'Phạm D'), man = await start(); await shared(man, 'd@gmail.com'); await add(man, 'd2');
        await man.route('**/rest/v1/rpc/**', r => r.abort()); await man.evaluate(() => HmvDongBo.openModal('on')); await man.click('#dbModal [data-db="tk-out"]');
        await man.waitForFunction(() => /chưa đăng xuất/.test((document.querySelector('#dbModal [data-db-status]') || {}).textContent), null, { timeout: 8000 }); assert.ok((await ids(man)).includes('d2')); assert.ok((await st(man)).shared);
        await man.unroute('**/rest/v1/rpc/**'); await out(man); assert.ok(!(await ids(man)).includes('d2')); await sync(d); assert.ok((await ids(d)).includes('d2'));
      }),
      check('tắt trình duyệt giữa lúc đổi dữ liệu: mở lại thì máy trở về như cũ, không gửi nhầm lên kho', async () => {
        const e = await first('e@gmail.com', 'e1', 'Võ E'), man = await start(); await add(man, 'may1'); await kid(man, 'Học sinh của máy'); await shared(man, 'e@gmail.com');
        await man.evaluate(() => { const m = JSON.parse(localStorage.getItem('hmv_dung_chung')); m.step = 'vao'; localStorage.setItem('hmv_dung_chung', JSON.stringify(m)); });
        await man.reload(); await man.waitForFunction(() => window.HmvDongBo && localStorage.getItem('hmv_dung_chung') === null, null, { timeout: 15000 }); await man.waitForTimeout(500); await ready(man);
        assert.deepEqual((await ids(man)).filter(i => i === 'may1' || i === 'e1'), ['may1']); assert.deepEqual(await names(man), ['Học sinh của máy']); await sync(e); assert.ok(!(await ids(e)).includes('may1'));
      }),
      check('đang ở máy dùng chung thì không ghép mã khác được; đăng nhập quá 10 giờ thì hỏi lại', async () => {
        await first('f@gmail.com', 'f1', 'Đỗ F'); const man = await start(); await shared(man, 'f@gmail.com');
        assert.match(await man.evaluate(() => HmvDongBo.pairMode('A'.repeat(26), 'both').then(() => '', e => e.message)), /đăng xuất trước/);
        await man.evaluate(() => { const m = JSON.parse(localStorage.getItem('hmv_dung_chung')); m.at = new Date(Date.now() - 20 * 3600000).toISOString(); localStorage.setItem('hmv_dung_chung', JSON.stringify(m)); });
        await man.reload(); await man.waitForSelector('#dbModal [data-db="tk-out"]', { timeout: 15000 }); assert.match(await man.locator('#dbModal').textContent(), /chưa đăng xuất/); await ready(man); await reloadBy(man, '#dbModal [data-db="tk-out"]'); assert.ok(!(await ids(man)).includes('f1'));
      }),
      check('chưa bật Google hoặc bấm hủy: báo rõ, máy giữ nguyên; mã 12 chữ số vẫn dùng được', async () => {
        const p = await start(390); await add(p, 'g1'); const said = re => p.waitForFunction(re => new RegExp(re).test((document.querySelector('#dbModal [data-db-status]') || {}).textContent), re, { timeout: 15000 });
        await login(p, 'g@gmail.com', { 'x-tat-google': '1' }); await said('chưa được bật'); await p.context().setExtraHTTPHeaders({}); await login(p, 'g@gmail.com', { 'x-huy': '1' }); await said('đã hủy');
        assert.equal(await st(p), null); assert.ok((await ids(p)).includes('g1')); await p.click('#dbModal [data-db="give"]'); await p.waitForSelector('#dbShortCode', { timeout: 15000 });
      }),
      check('chọn "Không phải dữ liệu của tôi" thì không đưa gì lên', async () => {
        const p = await start(); await add(p, 'h1'); await login(p, 'h@gmail.com'); await p.waitForSelector('#dbModal [data-db="tk-no"]', { timeout: 15000 }); await p.screenshot({ path: '/tmp/gm-lan-dau.png' }); await p.click('#dbModal [data-db="tk-no"]'); await p.waitForTimeout(300); assert.equal(accounts.has('h@gmail.com'), false); assert.equal(await st(p), null);
      }),
    ]);
    await check('không lỗi JavaScript', async () => assert.deepEqual(errors, []));
  } finally { await browser.close(); srv.close(); }
  console.log(`\n${pass}/${pass + failed.length} đạt`); if (failed.length) process.exit(1);
})();
