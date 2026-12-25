'use strict';
// Bản 2.87: mục Video Toán dùng chung API key, mô hình Gemini, lớp đang chọn của app; lưu video theo lớp; tải MP4.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/video-toan.cjs   (HMV_ANH=thư-mục để chụp ảnh)
// Trang và Gemini đều giả lập trong trình duyệt, không gọi dịch vụ thật. Tên học sinh là tên giả.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app'), GOC = 'https://hocmavui.example', ANH = process.env.HMV_ANH;
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message); } }
const TYPES = { js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json', woff2: 'font/woff2', png: 'image/png', svg: 'image/svg+xml' };
const KHOA = 'KHOA_GIA_DE_KIEM_THU_0000';
const kichBan = (them) => Object.assign({ title: 'Chia kẹo', gradeLabel: 'Toán Lớp 2', problemText: '', themeColor: '#059669', sceneEmoji: '🍬', diagramType: 'text_summary', diagramData: { unit: 'viên', rows: [{ left: '5 hộp', right: '30 viên kẹo' }, { left: '8 hộp như thế', right: 'mỗi hộp bằng nhau' }, { left: 'Hỏi 8 hộp', right: '? viên kẹo' }] },
  scenes: [{ type: 'intro', label: 'Bối cảnh', narration: '[HS1] xếp kẹo vào hộp', subtitle: '[HS1] xếp kẹo' }, { type: 'data1', label: 'Dữ kiện', narration: 'Năm hộp có 30 viên kẹo.', subtitle: '5 hộp: 30 viên' }, { type: 'summary', label: 'Câu hỏi', narration: 'Hỏi tám hộp như thế có bao nhiêu viên kẹo?', subtitle: '8 hộp: ? viên' }, { type: 'hint', label: 'Gợi ý', narration: 'Tìm một hộp trước.', subtitle: 'Tìm 1 hộp' }] }, them);
function giongGia() { const sr = 24000, b = Buffer.alloc(sr * 6 * 2); for (let i = 0; i < sr * 6; i++) { const t = i / sr, noi = t % 2 < 1.6; b.writeInt16LE(noi ? Math.round(9000 * Math.sin(t * 1400)) : 0, i * 2); } return b.toString('base64'); }
(async () => {
  const opts = process.env.HMV_CHROME ? { executablePath: process.env.HMV_CHROME } : fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {};
  const browser = await chromium.launch(Object.assign({ env: Object.assign({}, process.env, { LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' }), args: ['--autoplay-policy=no-user-gesture-required'] }, opts)); const errors = [], ngoai = [];
  const S = { treo: false, goi: [], ke: kichBan(), ttsLoi: false, mang: true };
  const mo = async (w, h, khoa, dt) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', acceptDownloads: true, isMobile: !!dt, hasTouch: !!dt });
    await ctx.route('**/*', async r => {
      const u = new URL(r.request().url());
      if (u.hostname === 'generativelanguage.googleapis.com') {
        if (!S.mang) return r.abort();
        const than = JSON.parse(r.request().postData()), model = u.pathname.match(/models\/([^:]+)/)[1]; S.goi.push({ model, than, key: r.request().headers()['x-goog-api-key'], url: u.href });
        const cors = { 'Access-Control-Allow-Origin': '*' };
        if (/tts/.test(model) && S.treo) return;
        if (/tts/.test(model)) return S.ttsLoi ? r.fulfill({ status: 429, headers: cors, json: { error: { status: 'RESOURCE_EXHAUSTED' } } }) : r.fulfill({ headers: cors, json: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: giongGia() } }] } }] } });
        return r.fulfill({ headers: cors, json: { candidates: [{ content: { parts: [{ text: JSON.stringify(S.ke) }] } }] } });
      }
      if (u.origin !== GOC) { if (/^https?:$/.test(u.protocol)) { ngoai.push(u.href); return r.abort(); } return r.continue(); }
      const p = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
      if (p === '/cau-hinh-dong-bo.json') return r.fulfill({ status: 404, body: '{}' });
      fs.readFile(path.join(APP, p), (e, d) => e ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ body: d, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream' }));
    });
    if (khoa) await ctx.addInitScript(k => localStorage.setItem('hmv_gemini_web_v1', JSON.stringify({ key: k, model: '' })), KHOA);
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
    await page.goto(GOC + '/'); await page.waitForFunction(() => window.audioDB && document.querySelector('.sidebar [data-view="videoToan"]') && document.getElementById('workspaceClass'), null, { timeout: 20000 });
    return { ctx, page };
  };
  const vao = async page => { await page.evaluate(() => openView('videoToan')); const f = page.frameLocator('#videoToanKhung'); await f.locator('#lopDangChon').waitFor(); await page.waitForFunction(() => { const w = document.getElementById('videoToanKhung').contentWindow; return w.hmvVideoToan && w.document.getElementById('problemInput').value; }); return f; };
  const chup = async (page, ten) => { if (ANH) { fs.mkdirSync(ANH, { recursive: true }); await page.waitForTimeout(700); await page.screenshot({ path: path.join(ANH, ten + '.png') }); } };
  const tao = async (f, de) => { await f.locator('#problemInput').fill(de); await f.locator('#btnGenerate').click(); await f.locator('#noticeBar:not(.hidden)', { hasText: /Đã tạo|Không thể/ }).waitFor({ timeout: 15000 }); return f.locator('#noticeBar').textContent(); };

  const A = await mo(1366, 768, true);
  await check('Menu bên trái có mục Video Toán ngay dưới Trợ lý AI; khung chỉ tải khi bấm vào', async () => {
    assert.equal(await A.page.locator('#videoToanKhung').count(), 0);
    assert.equal(await A.page.evaluate(() => document.querySelector('.sidebar [data-view="troLyAI"]').nextSibling.dataset.view), 'videoToan');
    await A.page.click('.sidebar [data-view="videoToan"]'); assert.ok(await A.page.locator('#videoToan.active #videoToanKhung').isVisible());
  });
  let f = await vao(A.page);
  await check('Hiện đúng lớp đang chọn, nhận API key của app, mở sẵn đề mẫu đúng khối', async () => {
    assert.match(await f.locator('#lopDangChon').textContent(), /Lớp 4/); assert.match(await f.locator('#apiKeyStatusLabel').textContent(), /sẵn sàng/);
    assert.match(await f.locator('#problemInput').inputValue(), /4A và 4B/);
  });
  await chup(A.page, 'may-tinh');
  await check('Tạo video: gọi đúng mô hình của app, khóa ở tiêu đề, gửi kèm khối lớp, che họ tên học sinh', async () => {
    await A.page.evaluate(() => { students[0].name = 'Nguyễn Văn Bưởi'; }); S.goi = [];
    assert.match(await tao(f, 'Nguyễn Văn Bưởi xếp 30 viên kẹo vào 5 hộp. Hỏi 8 hộp như thế có bao nhiêu viên kẹo?'), /Đã tạo xong/);
    const mac = fs.readFileSync(path.join(APP, 'ai-tren-web.js'), 'utf8').match(/DEFAULT_MODELS = (\{[^}]*\})/)[1], M = Function('return ' + mac)();
    assert.deepEqual(S.goi.map(g => g.model), [M.quality[0], M.tts[0]]);
    S.goi.forEach(g => { assert.equal(g.key, KHOA); assert.ok(!g.url.includes(KHOA)); assert.ok(!JSON.stringify(g.than).includes('Nguyễn Văn Bưởi')); });
    assert.match(JSON.stringify(S.goi[0].than), /học sinh lớp 4/);
    assert.match(JSON.stringify(S.goi[1].than), /Bưởi xếp kẹo/);
    assert.match(await f.locator('#problemInput').inputValue(), /Nguyễn Văn Bưởi/);
    assert.equal(await f.locator('#sceneJumpContainer button').count(), 3, 'không bật gợi ý thì bỏ cảnh gợi ý');
  });
  await check('Chuyển sang mục khác thì video dừng', async () => {
    assert.match(await f.locator('#playBtnLabel').textContent(), /Tạm dừng/); await A.page.evaluate(() => openView('dashboard'));
    assert.equal(await A.page.evaluate(() => document.getElementById('videoToanKhung').contentDocument.getElementById('playBtnLabel').textContent), 'Phát'); await vao(A.page);
  });
  await check('Tải MP4 có hình và tiếng, không cần thư viện từ mạng', async () => {
    /* Chrome trên Linux không có bộ mã hóa AAC: giả lập phần tiếng (khung AAC rỗng) để vẫn kiểm được đường đóng gói tệp. */
    await A.page.evaluate(async () => {
      const w = document.getElementById('videoToanKhung').contentWindow;
      if ((await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', numberOfChannels: 1, sampleRate: 48000, bitrate: 128000 })).supported) return;
      w.AudioEncoder = class { static async isConfigSupported() { return { supported: true }; } constructor(o) { this.o = o; } configure() {} async flush() {} close() {} encode(a) { const o = this.o, d = new Uint8Array([0x01, 0x40, 0x22, 0x80, 0xa3, 0x7f, 0xf8, 0x85]); o.output(new w.EncodedAudioChunk({ type: 'key', timestamp: a.timestamp, duration: Math.round(1024 / 48000 * 1e6), data: d }), { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 1, sampleRate: 48000, description: new Uint8Array([0x11, 0x88]) } }); } };
    });
    const coHinh = await A.page.evaluate(async () => (await AudioEncoder.isConfigSupported({ codec: 'opus', numberOfChannels: 1, sampleRate: 48000, bitrate: 128000 })).supported && (await VideoEncoder.isConfigSupported({ codec: 'avc1.42001f', width: 1280, height: 720 })).supported);
    assert.ok(coHinh, 'trình duyệt kiểm thử không mã hóa được H.264');
    let d = null; A.page.once('download', x => { d = x; }); await f.locator('#btnExport').click();
    await f.locator('#noticeBar', { hasText: /Đã tải|Không thể xuất/ }).waitFor({ timeout: 60000 }); assert.match(await f.locator('#noticeBar').textContent(), /Đã tải/); assert.ok(d);
    const b = fs.readFileSync(await d.path()); assert.equal(d.suggestedFilename(), 'Chia kẹo.mp4'); assert.ok(b.includes('avcC') && b.includes('mp4a')); if (ANH) fs.copyFileSync(await d.path(), path.join(ANH, 'thu.mp4'));
  });
  await check('Mở lại app khi mất mạng: video và giọng AI đã tạo vẫn phát được', async () => {
    await A.page.reload(); await A.page.waitForFunction(() => document.querySelector('.sidebar [data-view="videoToan"]')); f = await vao(A.page); S.mang = false; S.goi = [];
    await f.locator('#khoVideo button', { hasText: 'Chia kẹo' }).click(); await f.locator('#btnPlay').click(); await f.locator('#voiceModeBadge', { hasText: 'AI (' }).waitFor({ timeout: 8000 }); await f.locator('#btnPlay').click(); S.mang = true;
  });
  await check('Đổi lớp: danh sách video tách riêng từng lớp', async () => {
    const lop = await A.page.locator('#workspaceClass').inputValue();
    await A.page.selectOption('#workspaceGrade', '3'); await A.page.selectOption('#workspaceClass', { index: 1 }); await f.locator('#lopDangChon', { hasText: 'Lớp 3' }).waitFor(); await f.locator('#khoVideo', { hasText: 'Chưa có video' }).waitFor();
    await A.page.selectOption('#workspaceGrade', '4'); await A.page.selectOption('#workspaceClass', lop); await f.locator('#khoVideo button', { hasText: 'Chia kẹo' }).waitFor();
  });
  await check('AI trả 25 và 18 quả dạng đếm: không vẽ thành 12 quả mà chuyển sang tóm tắt chữ, giữ đúng số', async () => {
    S.ke = kichBan({ title: 'Cam', diagramType: 'counting', diagramData: { unit: 'quả', itemEmoji: '🍊', group1Label: 'Sáng', group1Count: 25, group2Label: 'Chiều', group2Count: 18, questionLabel: '? quả' } });
    await tao(f, 'Sáng bán 25 quả cam, chiều bán 18 quả. Hỏi cả ngày bán bao nhiêu quả?');
    const p = await A.page.evaluate(() => { const w = document.getElementById('videoToanKhung').contentWindow; return w.eval('currentPlan'); });
    assert.equal(p.diagramType, 'text_summary'); assert.equal(p.diagramData.rows[0].right, '25 quả'); assert.equal(p.diagramData.rows[1].right, '18 quả');
  });
  await check('Giọng AI hết lượt: báo rõ lý do, tạm dùng giọng máy, không lưu làm giọng chính', async () => {
    S.ttsLoi = true; S.ke = kichBan({ title: 'Hết lượt', scenes: kichBan().scenes.map(s => Object.assign({}, s, { narration: s.narration + ' Nhé.' })) });
    assert.match(await tao(f, 'Đề thử giọng.'), /giới hạn lượt dùng/); S.ttsLoi = false;
    assert.equal(await A.page.evaluate(() => document.getElementById('videoToanKhung').contentWindow.eval('kho("giong","readonly",s=>s.count())')), 2);
  });
  await check('Xóa video, gọi học sinh, mở Kết nối AI', async () => {
    const n = await f.locator('#khoVideo > div').count(); await f.getByLabel('Xóa video Cam').click(); await f.locator('#khoVideo > div').nth(n - 1).waitFor({ state: 'detached' });
    await f.locator('#btnCallStudent').click(); assert.ok(await A.page.locator('#picker.active').count()); await vao(A.page);
    await f.locator('#btnOpenApiModal').click(); assert.ok(await A.page.locator('#troLyAI.active #taKey').isVisible());
  });
  if (ANH) {   // chụp từng dạng sơ đồ để soát mắt
    await vao(A.page);
    for (const k of ['grade1', 'grade3', 'grade4', 'grade5', 'chu']) for (const c of ['intro', 'summary', 'hint']) {
      const u = await A.page.evaluate(([k, c]) => { const w = document.getElementById('videoToanKhung').contentWindow; return w.eval(`(()=>{stopPlayback();stopIdlePreview();const p=${k === 'chu' ? JSON.stringify(null) : `JSON.parse(JSON.stringify(SAMPLE_PLANS.${k}))`}||Object.assign({},SAMPLE_PLANS.grade4,{diagramType:'text_summary',diagramData:{hintText:'Tìm số kẹo của một hộp trước, rồi tính số kẹo của tám hộp.',rows:[{left:'5 hộp kẹo như nhau có tất cả',right:'30 viên kẹo'},{left:'8 hộp',right:'mỗi hộp bằng nhau, xếp đều'},{left:'Hỏi',right:'? viên kẹo'}]}});p.scenes=[p.scenes[0],p.scenes[1],Object.assign({},p.scenes[3],{type:'${c}'})];renderFrame(${c === 'intro' ? 2 : 90},[{start:0},{start:5},{start:10}],p);return canvas.toDataURL('image/jpeg',.8)})()`); }, [k, c]);
      fs.writeFileSync(path.join(ANH, `hinh-${k}-${c}.jpg`), Buffer.from(u.split(',')[1], 'base64'));
    }
  }
  await check('Bấm Phát, giọng AI chưa về: hiện tiến độ, vẫn bấm Tạo được và ra đúng video mới', async () => {
    await A.page.evaluate(() => openView('videoToan')); S.treo = true; await f.locator('#btnSampleGrade5').click(); await f.locator('#btnPlay').click(); await f.locator('#busyOverlay', { hasText: 'Đang tạo giọng đọc' }).waitFor();
    assert.ok(await f.locator('#btnGenerate').isEnabled()); S.treo = false; S.ke = kichBan({ title: 'Đề sau', scenes: kichBan().scenes.map(s => Object.assign({}, s, { narration: s.narration + ' Tiếp.' })) });
    assert.match(await tao(f, 'Đề làm sau.'), /Đã tạo xong video "Đề sau"/); assert.match(await f.locator('#genLabel').textContent(), /Tạo và phát/); assert.ok(await f.locator('#busyOverlay').isHidden());
  });
  await A.ctx.close();

  const B = await mo(390, 844, false, true);
  await check('Điện thoại 390px, chưa có key: vào từ mục Thêm, đề mẫu phát được, đề mới thì chỉ chỗ dán key, không tràn ngang', async () => {
    await B.page.click('[data-hmv-more]'); await B.page.click('#hmvMSheet [data-hmv-m="videoToan"]'); const g = await vao(B.page);
    assert.match(await g.locator('#apiKeyStatusLabel').textContent(), /Kết nối AI/);
    const tran = await B.page.evaluate(() => { const d = document.getElementById('videoToanKhung').contentDocument.documentElement; return [d.scrollWidth - d.clientWidth, document.documentElement.scrollWidth - innerWidth]; }); assert.deepEqual(tran.map(x => x > 1), [false, false], 'tràn ' + tran);
    await chup(B.page, 'dien-thoai');
    await g.locator('#btnPlay').click(); await g.locator('#playBtnLabel', { hasText: 'Tạm dừng' }).waitFor(); await g.locator('#btnPlay').click();
    await g.locator('#problemInput').fill('Đề mới'); await g.locator('#btnGenerate').scrollIntoViewIfNeeded(); await g.locator('#btnGenerate').click(); await g.locator('#genNotice', { hasText: 'Cần API key' }).waitFor();
    const thay = await B.page.evaluate(() => { const w = document.getElementById('videoToanKhung').contentWindow; return ['genNotice', 'btnGenKey'].map(i => { const r = w.document.getElementById(i).getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.top < w.innerHeight; }); }); assert.deepEqual(thay, [true, true], 'lời báo phải nằm trong màn hình');
    await g.locator('#btnGenKey').click(); assert.ok(await B.page.locator('#troLyAI.active #taKey').isVisible());
  });
  await B.ctx.close();
  await check('Tệp trong bộ nhớ đệm offline đều có thật; mục Video Toán không gọi trang ngoài', () => {
    const sw = fs.readFileSync(path.join(APP, 'sw.js'), 'utf8'); [...sw.matchAll(/'(\.\/[^']+\.[a-z0-9]+)'/g)].map(m => m[1]).filter(x => x !== './').forEach(x => assert.ok(fs.existsSync(path.join(APP, x)), 'thiếu ' + x));
    assert.deepEqual(ngoai.filter(u => /tailwind|jsdelivr|fonts\.g/.test(u)), []);
  });
  await check('Không có lỗi trang', () => assert.deepEqual(errors, []));
  await browser.close(); console.log(`\n${pass} đạt, ${failed.length} lỗi`); if (failed.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
