'use strict';
// Bản 2.88: mục Đồng hồ (đếm ngược, đếm xuôi, nhạc nền, chuông), giờ vẫn đếm khi sang mục khác.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/dong-ho.cjs   (HMV_ANH=thư-mục để chụp ảnh)
// Máy chủ tĩnh tại chỗ, không gọi dịch vụ thật.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app'), ANH = process.env.HMV_ANH;
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const TYPES = { js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', json: 'application/json', woff2: 'font/woff2', svg: 'image/svg+xml', png: 'image/png' };
(async () => {
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    if (p.startsWith('/api/') || p === '/cau-hinh-dong-bo.json') { r.writeHead(404); return r.end('{}'); }
    fs.readFile(path.join(APP, p), (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[p.split('.').pop()] || 'application/octet-stream' }); r.end(e ? '' : d); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const GOC = 'http://127.0.0.1:' + srv.address().port;
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(Object.assign({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--no-proxy-server'] }, opts)), errors = [], ngoai = [];
  const mo = async (w, h, sw, dt) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: sw ? 'allow' : 'block', isMobile: !!dt, hasTouch: !!dt }), page = await ctx.newPage();
    if (!sw) await ctx.route(u => !u.href.startsWith(GOC) && /^http/.test(u.protocol), r => r.abort());   // không để app gọi dịch vụ thật (bài mất mạng cần service worker nên không chặn kiểu này)
    page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
    page.on('request', q => { if (/dong-ho/.test(q.frame().url()) && !q.url().startsWith(GOC) && /^http/.test(q.url())) ngoai.push(q.url()); });
    await page.goto(GOC + '/'); await page.waitForFunction(() => window.audioDB && document.querySelector('.sidebar [data-view="dongHo"]'), null, { timeout: 20000 });
    return { ctx, page };
  };
  const vao = async page => { await page.evaluate(() => openView('dongHo')); const f = page.frameLocator('#dongHoKhung'); await f.locator('#go').waitFor(); await page.waitForFunction(() => document.getElementById('dongHoKhung').contentWindow.hmvDongHo); return f; };
  const so = f => f.locator('#dh').getAttribute('aria-label');
  const dat = async (f, m, s) => { await f.locator('#m').fill(String(m)); await f.locator('#s').fill(String(s)); };
  const chup = async (page, ten) => { if (ANH) { fs.mkdirSync(ANH, { recursive: true }); await page.waitForTimeout(500); await page.screenshot({ path: path.join(ANH, ten + '.png') }); } };
  const vua = page => page.evaluate(() => { const d = document.getElementById('dongHoKhung').contentDocument.documentElement; return d.scrollWidth <= d.clientWidth && d.scrollHeight <= d.clientHeight + 1 && document.documentElement.scrollWidth <= innerWidth; });

  const { ctx, page } = await mo(1366, 768); let f;
  await check('Menu trái có mục Đồng hồ ngay dưới Vòng quay; khung chỉ tải khi bấm vào', async () => {
    assert.equal(await page.locator('#dongHoKhung').count(), 0);
    assert.equal(await page.evaluate(() => document.querySelector('.sidebar [data-view="picker"]').nextSibling.dataset.view), 'dongHo');
    await page.click('.sidebar [data-view="dongHo"]'); f = await vao(page); assert.ok(await page.locator('#dongHo.active #dongHoKhung').isVisible()); assert.ok(await vua(page));
  });
  await chup(page, 'may-tinh');
  await check('Đếm ngược chạy, tạm dừng đứng yên', async () => {
    await dat(f, 1, 0); await f.locator('#go').click(); await page.waitForTimeout(2300); assert.match(await so(f), /0 phút 5[78] giây/);
    await f.locator('#go').click(); const a = await so(f); await page.waitForTimeout(1300); assert.equal(await so(f), a); await f.locator('#go').click();
  });
  await check('Sang mục khác giờ vẫn đếm, nhạc nền tắt, nút nhỏ hiện giờ và đưa về Đồng hồ', async () => {
    await page.evaluate(() => openView('groups')); const n = page.locator('#dongHoNut'); await n.waitFor(); const a = await n.textContent(); await chup(page, 'nut-nho'); await page.waitForTimeout(1500); assert.notEqual(await n.textContent(), a);
    await n.click(); assert.ok(await page.locator('#dongHo.active').count()); await n.waitFor({ state: 'hidden' }); await f.locator('#re').click();
  });
  await check('Hết giờ khi đang ở mục khác vẫn báo; quay về tắt được chuông', async () => {
    await dat(f, 0, 2); await f.locator('#go').click(); await page.evaluate(() => openView('dashboard'));
    await page.locator('#dongHoNut.reo', { hasText: 'Hết giờ' }).waitFor({ timeout: 6000 }); await page.locator('#dongHoNut').click();
    assert.equal(await f.locator('#go').textContent(), 'Tắt chuông'); await f.locator('#go').click(); assert.equal(await f.locator('#go').textContent(), 'Chạy lại'); await f.locator('#re').click();
  });
  await check('Đếm xuôi đến mốc thì dừng', async () => {
    await f.locator('#mode [data-v=up]').click(); await dat(f, 0, 2); await f.locator('#go').click(); await f.locator('#ten', { hasText: 'Hết giờ rồi' }).waitFor({ timeout: 6000 }); assert.match(await so(f), /2 giây/); await f.locator('#go').click(); await f.locator('#re').click(); await f.locator('#mode [data-v=down]').click();
  });
  await check('Bấm nghe thử hết các tiếng nhạc và chuông có sẵn, không lỗi', async () => {
    await f.locator('#bSet').click(); for (const v of ['tick', 'em', 'mua', 'chim', 'vui']) await f.locator(`#nhac [data-v=${v}]`).click(); for (const v of ['truong', 'trong', 'ding', 'ken', 'reng']) await f.locator(`#chuong [data-v=${v}]`).click(); await page.waitForTimeout(500); await f.locator('#dong').click();
  });
  await check('Phóng to phủ kín màn hình, rời mục thì trở lại bình thường', async () => {
    await f.locator('#bBig').click(); await page.waitForTimeout(400); const b = await page.locator('#dongHoKhung').boundingBox(); assert.deepEqual([b.x, b.y, b.width], [0, 0, await page.evaluate(() => innerWidth)]); await chup(page, 'phong-to');
    await page.evaluate(() => openView('dashboard')); assert.equal(await page.evaluate(() => document.documentElement.classList.contains('hmv-dong-ho-to')), false);
  });
  await check('Tải lại trang vẫn nhớ thời gian đã đặt', async () => { f = await vao(page); await f.locator('#chon [data-v="900"]').click(); await page.reload(); await page.waitForFunction(() => document.querySelector('.sidebar [data-view="dongHo"]')); f = await vao(page); assert.match(await so(f), /15 phút/); });
  await ctx.close();
  await check('Điện thoại 390px: vừa khung, không tràn', async () => { const d = await mo(390, 844, false, true); await vao(d.page); assert.ok(await vua(d.page)); await chup(d.page, 'dien-thoai'); await d.page.frameLocator('#dongHoKhung').locator('#bBig').click(); await d.page.frameLocator('#dongHoKhung').locator('#go').click(); await chup(d.page, 'dien-thoai-to'); await d.ctx.close(); });
  await check('Mất mạng, tải lại trang vẫn mở được Đồng hồ', async () => {
    const d = await mo(1280, 720, true); await d.page.waitForFunction(async () => { const c = await caches.open((await caches.keys()).find(k => /2\.8[89]|2\.9/.test(k)) || 'x'); return !!(await c.match('./dong-ho.html')) && !!(await c.match('./assets/fonts/Baloo2-800-vietnamese.woff2')); }, null, { timeout: 30000 });
    await d.page.reload(); await d.ctx.setOffline(true); await d.page.reload(); await d.page.waitForFunction(() => document.querySelector('.sidebar [data-view="dongHo"]'), null, { timeout: 20000 }); const g = await vao(d.page); assert.match(await so(g), /5 phút/); await d.ctx.close();
  });
  await check('Không lỗi trang, không gọi địa chỉ ngoài', async () => { assert.deepEqual(errors, []); assert.deepEqual(ngoai, []); });
  await browser.close(); srv.close(); console.log(`\n${pass} đạt, ${failed.length} lỗi`); if (failed.length) process.exit(1);
})();
