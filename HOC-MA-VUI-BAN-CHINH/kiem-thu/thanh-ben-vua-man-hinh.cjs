'use strict';
// Bản 2.80: thanh bên trái vừa chiều cao màn hình; nút "Cập nhật phiên bản mới" và "Cài đặt & dữ liệu" luôn thấy.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/thanh-ben-vua-man-hinh.cjs
// Máy chủ tĩnh tại chỗ, không gọi dịch vụ thật.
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
  // Màn hình lớn (bảng tương tác 1920×1080), máy tính phổ biến, máy tính phóng to 150% (1280×600), màn hình rất thấp.
  for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720], [1366, 650], [1280, 600], [1024, 560]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } }); page.on('pageerror', e => errors.push(e.message));
    await page.goto(url); await page.waitForFunction(() => window.audioDB && document.querySelector('.nav-tools .hmv-update-btn'), null, { timeout: 20000 });
    await check(`${w}×${h}: thanh bên không dài quá màn hình, nút Cập nhật và Cài đặt nằm trong màn hình`, async () => {
      const r = await page.evaluate(() => { const s = document.querySelector('.sidebar'), box = e => { const b = e.getBoundingClientRect(); return [b.top, b.bottom]; }; return { sh: s.scrollHeight, ch: s.clientHeight, vh: innerHeight, up: box(document.querySelector('.nav-tools .hmv-update-btn')), set: box(document.querySelector('.nav-tools [data-view="settings"]')) }; });
      assert.ok(r.ch <= r.vh + 1, 'thanh cao ' + r.ch + ' > màn hình ' + r.vh);
      assert.ok(r.sh <= r.ch + 2, 'nội dung tràn ' + r.sh + ' > ' + r.ch);
      for (const [n, b] of [['Cập nhật', r.up], ['Cài đặt', r.set]]) assert.ok(b[0] >= 0 && b[1] <= r.vh, n + ' nằm ngoài màn hình: ' + b.join('–'));
    });
    await check(`${w}×${h}: mục cuối của danh sách chức năng cuộn tới được và bấm được`, async () => {
      const last = page.locator('.nav-main button:visible').last(); await last.scrollIntoViewIfNeeded();
      const ok = await last.evaluate(b => { const r = b.getBoundingClientRect(), list = b.closest('.nav-main').getBoundingClientRect(); return r.top >= list.top - 1 && r.bottom <= list.bottom + 1; });
      assert.ok(ok, 'mục cuối không hiện hết'); await last.click();
    });
    await page.close();
  }
  await check('Không có lỗi trang', () => assert.deepEqual(errors, []));
  await browser.close(); srv.close();
  console.log(`\n${pass} đạt, ${failed.length} lỗi`); if (failed.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
