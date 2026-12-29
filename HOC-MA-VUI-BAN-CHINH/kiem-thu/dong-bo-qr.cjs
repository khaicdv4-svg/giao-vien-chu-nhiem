'use strict';
// Đồng bộ máy tính – điện thoại bằng mã QR (05/12/2026). Máy chủ giả trong bộ nhớ, cùng luật với
// supabase/migrations/20261205120000_hmv_dong_bo_qr.sql. Không gọi dịch vụ thật.
// Chạy: node HOC-MA-VUI-BAN-CHINH/kiem-thu/dong-bo-qr.cjs   (HMV_CHROME=/duong/dan/chrome nếu cần)
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
const M = require('../app/dong-bo.js');
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const type = p => p.endsWith('.js') ? 'text/javascript; charset=utf-8' : p.endsWith('.css') ? 'text/css' : p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.json') ? 'application/json' : p.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
const vault = new Map(); let calls = 0;
(async () => {
  // Phần thuần: mã ghép và gộp
  await check('mã ghép 26 ký tự, gõ thường / có gạch / nhầm 0-O vẫn đọc đúng', async () => {
    const raw = new Uint8Array(16).map((_, i) => i * 13 + 7), code = M.toB32(raw);
    assert.equal(code.length, 26); assert.deepEqual([...M.fromB32(M.prettyCode(code).toLowerCase())], [...raw]); assert.equal(M.fromB32('ABC'), null);
  });
  await check('gộp: máy mới lấy dữ liệu kho chung, giữ mục riêng; sửa sau thắng; xóa lan sang máy kia', async () => {
    const put = (loc, r) => { loc = { ...loc }; r.apply.forEach(k => { if (r.doc[k].v == null) delete loc[k]; else loc[k] = r.doc[k].v; }); return loc; };
    let A = { a: '1', b: '2' }, r = M.merge(A, {}, {}, 100, false), S = r.doc, tA = r.tracked;
    let P = { b: 'cu', c: '3' }; r = M.merge(P, {}, S, 200, true); P = put(P, r); S = r.doc; let tP = r.tracked;
    assert.deepEqual(P, { a: '1', b: '2', c: '3' });
    assert.equal(M.merge(P, tP, M.remoteFromTracked(tP), 210, false).push, false);
    A = { ...A, c: '3' }; tA = M.merge(A, tA, S, 300, false).tracked;
    A.a = '1x'; delete A.b; r = M.merge(A, tA, M.remoteFromTracked(tA), 310, false); S = r.doc;
    r = M.merge(P, tP, S, 400, false); P = put(P, r); assert.deepEqual(P, { a: '1x', c: '3' });
  });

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
  const mk = async (width) => { const ctx = await browser.newContext({ viewport: { width, height: 900 } }); const page = await ctx.newPage(); page.on('pageerror', e => errors.push(width + ': ' + e.message)); page.on('dialog', d => d.accept()); return page; };
  const sets = page => page.evaluate(() => new Promise(res => { const r = audioDB.transaction('questionSets').objectStore('questionSets').getAll(); r.onsuccess = () => res(r.result.filter(s => !/^mau-/.test(s.id))); }));
  const names = page => page.evaluate(() => students.map(s => s.name));
  try {
    const pc = await mk(1280), phone = await mk(390);
    await pc.goto(url); await ready(pc);
    await pc.evaluate(() => new Promise(res => {
      students.push({ name: 'Trần Đồng Bộ', team: 1, score: 0, status: 'Có mặt' }); saveAll();
      const set = { id: 'bo-dong-bo', name: 'Bộ đồng bộ', questions: [{ id: 'q1', kind: 'ABCD', type: 'ABCD', text: 'Số liền sau của 99?', answers: ['98', '100', '101', '90'], options: ['98', '100', '101', '90'], correct: 1, correctAnswers: [1] }], updatedAt: new Date().toISOString() };
      const tx = audioDB.transaction('questionSets', 'readwrite'); tx.objectStore('questionSets').put(set); tx.oncomplete = res;
    }));
    let code = '';
    await check('Trang chủ: thẻ Đồng bộ nằm cạnh mã QR “Quét để trải nghiệm”; Cài đặt có lối tắt', async () => {
      assert.equal(await pc.locator('#hmvQrHomeRow > .hmv-qr-inline').count(), 1);
      assert.equal(await pc.locator('#hmvQrHomeRow > #dongBoCard').count(), 1);
      assert.equal(await pc.locator('#settings #dongBoCard').count(), 0);
      await pc.evaluate(() => openView('settings')); await pc.click('#dongBoLoiTat [data-db="open"]'); await pc.waitForTimeout(200);
      assert.equal(await pc.locator('#dbModal:not([hidden]) [data-db="give"]').count(), 1); await pc.click('#dbModal [data-db="close"]');
      await pc.evaluate(() => openView('dashboard')); await pc.waitForTimeout(200);
      const a = await pc.locator('#hmvQrHomeRow > .hmv-qr-inline').boundingBox(), b = await pc.locator('#dongBoCard').boundingBox();
      assert.ok(b.x >= a.x + a.width - 2 && b.y < a.y + a.height && a.y < b.y + b.height, 'hai ô phải nằm cạnh nhau trên máy tính: ' + JSON.stringify([a, b]));
    });
    let shortCode = '';
    await check('máy tính: mục “🔗 Đồng bộ các máy” ở menu trái → “Máy này đã có dữ liệu” → hiện mã 12 chữ số to, dữ liệu lên máy chủ; QR hiện sẵn bên dưới mã', async () => {
      await pc.evaluate(() => openView('dashboard'));
      await pc.click('#dbTopBtn'); await pc.click('#dbModal [data-db="give"]');
      await pc.waitForSelector('#dbShortCode', { timeout: 15000 });
      shortCode = (await pc.locator('#dbShortCode').textContent()).trim(); assert.match(shortCode, /^\d{4} \d{4} \d{4}$/);
      code = await pc.evaluate(() => HmvDongBo.state().code); assert.equal(code.length, 26);
      assert.equal(vault.size, 2, 'kho dữ liệu + mã ngắn');
      await pc.screenshot({ path: '/tmp/db-ma-ngan.png' });
      await pc.waitForSelector('#dbModal .db-qr-img svg', { timeout: 15000 }); await pc.screenshot({ path: '/tmp/db-ma-ngan-qr.png' });
      const png = await pc.locator('#dbModal .db-qr-img').screenshot();
      const { PNG } = require('pngjs'), jsQR = require('jsqr'), img = PNG.sync.read(png), hit = jsQR(new Uint8ClampedArray(img.data), img.width, img.height);
      assert.ok(hit, 'QR không đọc được'); assert.equal(hit.data, url + '#ghep=' + code);
      await pc.click('#dbModal [data-db="close"]');
    });
    await check('màn hình tương tác (1920, không camera): “🔗 Đồng bộ các máy” → “Máy này cần nhận dữ liệu” → gõ 12 chữ số → nhận đủ dữ liệu; mã dùng xong bị xóa', async () => {
      const board = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); board.on('pageerror', e => errors.push('board: ' + e.message));
      await board.goto(url); await ready(board);
      await board.click('#dbTopBtn'); await board.click('#dbModal [data-db="take"]');
      await board.locator('#dbShortInput').pressSequentially(shortCode.replace(/ /g, ''));
      assert.equal(await board.inputValue('#dbShortInput'), shortCode);
      await board.screenshot({ path: '/tmp/db-nhap-ma.png' });
      await board.click('#dbModal [data-db="join-short"]');
      await board.click('#dbModal [data-way="both"]');
      await board.waitForFunction(() => HmvDongBo.state() && HmvDongBo.state().last, null, { timeout: 15000 });
      assert.ok((await sets(board)).some(s => s.id === 'bo-dong-bo'));
      assert.ok((await names(board)).includes('Trần Đồng Bộ'));
      await board.waitForFunction(() => /Xong!/.test(document.querySelector('#dbModal [data-db-status]').textContent), null, { timeout: 5000 });
      await board.screenshot({ path: '/tmp/db-xong.png' });
      await board.waitForTimeout(300);
      assert.ok([...vault.values()].some(r => r.du_lieu === 'v1:x'), 'mã ngắn phải bị xóa sau khi dùng');
      const p4 = await mk(1280); await p4.goto(url); await ready(p4); await p4.evaluate(() => HmvDongBo.openModal('take'));
      await p4.fill('#dbShortInput', shortCode); await p4.click('#dbModal [data-db="join-short"]');
      await p4.waitForFunction(() => /đã dùng/.test(document.querySelector('#dbModal [data-db-status]').textContent), null, { timeout: 15000 });
      assert.equal(await p4.evaluate(() => HmvDongBo.state()), null);
      // 2.85b: máy ĐÃ ghép mở hộp vẫn thấy ngay ô nhập mã (thầy báo không thấy chỗ nhập)
      await board.click('#dbModal [data-db="close"]'); await board.click('#dbTopBtn');
      assert.equal(await board.locator('#dbModal #dbShortInput').count(), 1, 'máy đã ghép phải có ô nhập mã');
      await board.click('#dbModal [data-db="give"]'); await board.waitForSelector('#dbShortCode', { timeout: 15000 });
      assert.equal(await board.locator('#dbModal [data-db="take"]').count(), 1, 'màn hình mã phải có nút Nhập mã ở đây');
      const again = (await board.locator('#dbShortCode').textContent()).trim();
      await pc.click('#dbTopBtn'); await pc.fill('#dbModal #dbShortInput', again); await pc.screenshot({ path: '/tmp/db-o-nhap-da-ghep.png' });
      await pc.click('#dbModal [data-db="join-short"]');
      await pc.waitForFunction(() => /đã dùng chung/.test(document.querySelector('#dbModal [data-db-status]').textContent), null, { timeout: 15000 });
      await pc.click('#dbModal [data-db="close"]');
      await board.context().close(); await p4.context().close();
    });
    await check('xung đột thật: máy khác ghi trước giữa chừng → máy này đọc lại, gộp rồi ghi, không mất dữ liệu', async () => {
      const row = [...vault.values()][0], snap = row.du_lieu; row.rev += 1; // giả một máy khác vừa ghi (cùng nội dung)
      await pc.evaluate(() => { students.push({ name: 'Sau Xung Đột', team: 1, score: 0, status: 'Có mặt' }); saveAll(); });
      assert.equal(await pc.evaluate(() => HmvDongBo.syncOnce()), true);
      assert.notEqual([...vault.values()][0].du_lieu, snap);
    });
    await check('máy chủ chỉ giữ dữ liệu đã mã hóa: không thấy tên học sinh hay nội dung câu hỏi', async () => {
      const blob = [...vault.values()][0].du_lieu; assert.match(blob, /^v1:[zp]:/);
      const plain = Buffer.from(blob.slice(5), 'base64').toString('latin1'); assert.doesNotMatch(plain, /Đồng Bộ|Tran|liền sau|bo-dong-bo/);
    });
    await check('điện thoại: mở đường link trong QR → hỏi chiều đồng bộ → nhận đủ bộ câu hỏi và học sinh; link bị xóa khỏi thanh địa chỉ', async () => {
      await phone.goto(url + '#ghep=' + code); await ready(phone);
      await phone.click('#dbModal [data-way="both"]', { timeout: 15000 });
      await phone.waitForFunction(() => HmvDongBo.state() && HmvDongBo.state().last, null, { timeout: 15000 });
      assert.ok((await sets(phone)).some(s => s.id === 'bo-dong-bo'));
      assert.ok((await names(phone)).includes('Trần Đồng Bộ'));
      await phone.click('#dbModal [data-db="close"]');
      assert.equal(await phone.evaluate(() => location.hash), '');
    });
    await check('điện thoại thêm câu hỏi và học sinh → máy tính bấm “Đồng bộ ngay” là thấy', async () => {
      await phone.evaluate(() => new Promise(res => { const st = audioDB.transaction('questionSets', 'readwrite').objectStore('questionSets'); const g = st.get('bo-dong-bo'); g.onsuccess = () => { const s = g.result; s.questions.push({ id: 'q2', kind: 'TRUEFALSE', type: 'TRUEFALSE', text: '5 > 3', answers: ['Đúng', 'Sai'], options: ['Đúng', 'Sai'], correct: 0, correctAnswers: [0] }); st.put(s); }; g.transaction.oncomplete = res; }));
      await phone.evaluate(() => { students.push({ name: 'Lê Điện Thoại', team: 2, score: 0, status: 'Có mặt' }); saveAll(); });
      assert.equal(await phone.evaluate(() => HmvDongBo.syncOnce()), true);
      await pc.click('#dongBoCard [data-db="now"]'); await pc.waitForFunction(() => /Đã đồng bộ/.test(document.getElementById('dbStatus').textContent), null, { timeout: 15000 });
      const s = (await sets(pc)).find(x => x.id === 'bo-dong-bo'); assert.equal(s.questions.length, 2);
      assert.ok((await names(pc)).includes('Lê Điện Thoại'));
      assert.ok(await pc.evaluate(() => window.questionBankSets.find(x => x.id === 'bo-dong-bo').questions.length === 2));
    });
    await check('máy tính xóa bộ câu hỏi → điện thoại hỏi lại, chọn xóa thì mất bộ đó', async () => {
      await pc.evaluate(() => new Promise(res => { const tx = audioDB.transaction('questionSets', 'readwrite'); tx.objectStore('questionSets').delete('bo-dong-bo'); tx.oncomplete = res; }));
      await pc.evaluate(() => HmvDongBo.syncOnce()); await phone.evaluate(() => HmvDongBo.syncOnce());
      assert.ok((await sets(phone)).some(s => s.id === 'bo-dong-bo'), 'chưa hỏi thì chưa được xóa');
      await phone.evaluate(() => HmvDongBo.decideHeld(['qs:bo-dong-bo']));
      assert.ok(!(await sets(phone)).some(s => s.id === 'bo-dong-bo'));
    });
    await check('hai máy sửa xen kẽ → gộp đủ, không mất thay đổi nào', async () => {
      await pc.evaluate(() => { students.push({ name: 'Máy Tính Ghi', team: 1, score: 0, status: 'Có mặt' }); saveAll(); });
      await pc.evaluate(() => HmvDongBo.syncOnce());
      await phone.evaluate(() => new Promise(res => { const tx = audioDB.transaction('questionSets', 'readwrite'); tx.objectStore('questionSets').put({ id: 'bo-dt', name: 'Bộ của điện thoại', questions: [] }); tx.oncomplete = res; }));
      assert.equal(await phone.evaluate(() => HmvDongBo.syncOnce()), true);
      await pc.evaluate(() => HmvDongBo.syncOnce());
      assert.ok((await names(phone)).includes('Máy Tính Ghi')); assert.ok((await sets(pc)).some(s => s.id === 'bo-dt'));
    });
    await check('không đổi gì thì không gửi lại dữ liệu (chỉ hỏi phiên bản)', async () => {
      const before = [...vault.values()][0].rev; await pc.evaluate(() => HmvDongBo.syncOnce()); await phone.evaluate(() => HmvDongBo.syncOnce());
      assert.equal([...vault.values()][0].rev, before);
    });
    await check('gõ sai mã ghép → báo lỗi, không ghép', async () => {
      const p3 = await mk(390); await p3.goto(url); await ready(p3); await p3.evaluate(() => openView('dashboard'));
      await p3.click('#dongBoCard [data-db="take"]');
      const st = () => p3.locator('#dbModal [data-db-status]').textContent();
      await p3.fill('#dbShortInput', '123'); await p3.click('#dbModal [data-db="join-short"]'); assert.match(await st(), /đủ 12 chữ số/);
      await p3.fill('#dbShortInput', '1234 5678 9012'); await p3.click('#dbModal [data-db="join-short"]');
      await p3.waitForFunction(() => /Mã không đúng/.test(document.querySelector('#dbModal [data-db-status]').textContent), null, { timeout: 15000 });
      await p3.click('#dbModal .db-more summary');
      await p3.fill('#dbCodeInput', 'ABC'); await p3.click('#dbModal [data-db="join"]'); assert.match(await st(), /Mã ghép không đúng/);
      await p3.fill('#dbCodeInput', 'AAAAA-AAAAA-AAAAA-AAAAA-AAAAA-A'); await p3.click('#dbModal [data-db="join"]');
      await p3.waitForFunction(() => /Không tìm thấy kho/.test(document.querySelector('#dbModal [data-db-status]').textContent), null, { timeout: 15000 });
      assert.equal(await p3.evaluate(() => HmvDongBo.state()), null);
      await p3.screenshot({ path: '/tmp/db-p3.png' });
    });
    await check('“Ngừng đồng bộ trên máy này” → dữ liệu trên máy giữ nguyên, thẻ về trạng thái chưa ghép', async () => {
      await phone.evaluate(() => openView('dashboard')); await phone.waitForTimeout(200);
      await phone.screenshot({ path: '/tmp/db-phone.png', fullPage: false });
      await phone.click('#dongBoCard [data-db="stop"]');
      assert.equal(await phone.evaluate(() => HmvDongBo.state()), null);
      assert.ok((await names(phone)).includes('Máy Tính Ghi'));
      assert.equal(await phone.locator('#dongBoCard [data-db="give"]').count(), 1);
    });
    await pc.screenshot({ path: '/tmp/db-pc.png' });
    await check('không lỗi JavaScript', async () => assert.deepEqual(errors, []));
  } finally { await browser.close(); srv.close(); }
  console.log(`\n${pass}/${pass + failed.length} đạt`); if (failed.length) process.exit(1);
})();
