'use strict';
// Bản 2.76: hỗ trợ giáo viên Tiếng Anh – AI soạn/rà soát câu tiếng Anh (Global Success), đọc to giọng Anh,
// Bảng con chấm chính tả tiếng Anh, bộ mẫu Tiếng Anh lớp 3–5.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/tieng-anh.cjs
// Máy chủ tĩnh tại chỗ; AI và giọng đọc là hàm giả trong trang, không gọi Gemini thật. Tên học sinh là tên giả.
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
  const play = async (page, setId, g) => { await page.evaluate(() => openView('questions')); await page.waitForTimeout(150); await page.click('#questions [data-kho-play="' + setId + '"]'); await page.waitForSelector('#khoModal'); await page.click('#khoModal [data-kho-start="' + g + '"]'); await page.waitForTimeout(1300); };
  const fresh = async (voices, init) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
    await page.addInitScript(m => { window.__fakeVoiceMode = m; }, voices || 'vi');
    await page.addInitScript({ path: path.join(__dirname, 'fake-speech.js') });
    if (init) await page.addInitScript(init);
    await page.goto(url); await page.waitForFunction(() => window.audioDB && window.hmvTroLyAI && window.hmvDocTo && window.hmvBangCon && document.getElementById('workspaceClass'), null, { timeout: 20000 });
    await page.waitForFunction(() => (window.questionBankSets || []).some(s => s.id === 'mau-14-tieng-anh-lop-4'), null, { timeout: 10000 });
    await page.evaluate(() => {
      window.__aiCalls = [];
      window.hmvAiFetch = (u, init) => {
        const body = init && init.body ? JSON.parse(init.body) : {}; window.__aiCalls.push({ url: String(u), body });
        const res = o => Promise.resolve(new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } }));
        if (/bảng con/i.test(body.system || '')) return res({ ok: true, text: '[]', model: 'gia' });
        return res({ ok: true, text: JSON.stringify({ questions: [{ text: 'I ___ a student.', kind: 'ABCD', answers: ['am', 'is', 'are', 'be'], correct: 0, answerText: '', explanation: 'Chủ ngữ I đi với am.', level: 'Mức 1' }] }), model: 'gia' });
      };
    });
    return { ctx, page };
  };
  try {
    await check('AI soạn câu: môn Tiếng Anh dùng lời dặn riêng (Global Success, câu hỏi bằng tiếng Anh, giải thích tiếng Việt); môn khác giữ nguyên', async () => {
      const { ctx, page } = await fresh();
      const r = await page.evaluate(() => {
        const T = hmvTroLyAI._test, f = { grade: '4', subject: 'Tiếng Anh', topic: 'Unit 3 – My week', count: 5, kind: 'ABCD', level: 'ALL' };
        return { en: T.qSystem(f), vi: T.qSystem({ subject: 'Toán' }), pEn: T.questionPrompt(f), pVi: T.questionPrompt(Object.assign({}, f, { subject: 'Toán' })) };
      });
      assert.match(r.en, /Global Success/); assert.match(r.en, /viết bằng tiếng Anh/); assert.match(r.en, /explanation\) viết bằng tiếng Việt/);
      assert.doesNotMatch(r.en, /dùng tiếng Việt chuẩn/);
      assert.match(r.vi, /dùng tiếng Việt chuẩn/); assert.doesNotMatch(r.vi, /Global Success/);
      assert.match(r.pEn, /sách Tiếng Anh 4 Global Success/); assert.match(r.pEn, /Odd one out/); assert.match(r.pEn, /Không soạn câu cần nghe âm thanh/);
      assert.match(r.pEn, /Unit\/bài này trong sách Tiếng Anh 4 Global Success/);
      assert.match(r.pEn, /Không trộn tiếng Việt vào câu hỏi/);
      assert.doesNotMatch(r.pVi, /Global Success/);
      const p3 = await page.evaluate(() => hmvTroLyAI._test.questionPrompt({ grade: '3', subject: 'Tiếng Anh', topic: 'Unit 1', count: 3, kind: 'ABCD', level: 'ALL' }));
      assert.match(p3, /Lớp 3 được viết lệnh bằng tiếng Việt thật ngắn/);
      await ctx.close();
    });
    await check('AI rà soát: môn Tiếng Anh kiểm tra chính tả, ngữ pháp tiếng Anh; môn khác không có mục này', async () => {
      const { ctx, page } = await fresh();
      const r = await page.evaluate(() => ({ en: hmvTroLyAI._test.reviewPrompt({ grade: '5', subject: 'Tiếng Anh', topic: 'Unit 2' }), vi: hmvTroLyAI._test.reviewPrompt({ grade: '5', subject: 'Toán', topic: '' }) }));
      assert.match(r.en, /7\. Môn Tiếng Anh/); assert.match(r.en, /Tiếng Anh 5 Global Success/); assert.match(r.en, /Danh sách câu hỏi \(JSON\):$/);
      assert.doesNotMatch(r.vi, /Môn Tiếng Anh/); assert.match(r.vi, /6\. Mức độ theo Thông tư 27/); assert.match(r.vi, /Danh sách câu hỏi \(JSON\):$/);
      await ctx.close();
    });
    await check('Tạo câu hỏi nhanh trong trò chơi (quickQuestions) gửi lời dặn tiếng Anh khi chọn môn Tiếng Anh', async () => {
      const { ctx, page } = await fresh();
      const n = await page.evaluate(() => hmvTroLyAI.quickQuestions({ grade: '4', subject: 'Tiếng Anh', topic: 'Unit 1', count: 1, kind: 'ABCD' }).then(r => r.list.length));
      assert.equal(n, 1);
      const call = await page.evaluate(() => window.__aiCalls[window.__aiCalls.length - 1].body);
      assert.match(call.system, /Global Success/); assert.match(JSON.stringify(call.contents), /Quy cách riêng môn Tiếng Anh/);
      await page.evaluate(() => hmvTroLyAI.quickQuestions({ grade: '4', subject: 'Toán', topic: 'Phân số', count: 1, kind: 'ABCD' }));
      const call2 = await page.evaluate(() => window.__aiCalls[window.__aiCalls.length - 1].body);
      assert.doesNotMatch(call2.system, /Global Success/);
      await ctx.close();
    });
    await check('Đọc to: tách phần tiếng Việt và tiếng Anh trong câu; câu Toán, Đúng/Sai vẫn là tiếng Việt', async () => {
      const { ctx, page } = await fresh();
      const r = await page.evaluate(() => { const R = hmvDocTo._test.runs; return {
        mix: R('Chọn từ đúng: I ___ a student.', false), en: R("What's your name?", false), math: R('5 cm + 3 cm = ?', false), vi: R('Sai', false), one: R('cat', true) }; });
      assert.deepEqual(r.mix.map(x => x.lang), ['vi', 'en']); assert.equal(r.mix[1].text, 'I ... a student.');
      assert.deepEqual(r.en.map(x => x.lang), ['en']);
      assert.deepEqual(r.math.map(x => x.lang), ['vi']); assert.match(r.math[0].text, /xăng-ti-mét cộng/);
      assert.deepEqual(r.vi.map(x => x.lang), ['vi']);
      assert.deepEqual(r.one.map(x => x.lang), ['en']);
      await ctx.close();
    });
    await check('Đọc to trong Kéo co: câu tiếng Anh đọc bằng giọng Anh của máy, phương án tiếng Anh cũng giọng Anh', async () => {
      const { ctx, page } = await fresh('vi');
      await play(page, 'mau-14-tieng-anh-lop-4', 'tug');
      await page.waitForSelector('.tug-question h2 .hmv-dt-btn', { timeout: 8000 });
      assert.equal(await page.evaluate(() => hmvDocTo._test.en()), 'Microsoft David - English (United States)');
      await page.evaluate(() => { hmvDocTo.stop(); window.__spoken.length = 0; });
      await page.click('.tug-question h2 .hmv-dt-btn');
      await page.waitForFunction(() => window.__spoken.length > 0 && hmvDocTo.state().state === 'idle', null, { timeout: 10000 });
      const sp = await page.evaluate(() => window.__spoken.slice()), cur = await page.evaluate(() => hmvDocTo._test.current());
      assert.ok(sp.length >= 1, 'có đọc');
      assert.ok(sp.every(x => /David/.test(x.voice) && x.lang === 'en-US'), JSON.stringify(sp));
      assert.match(sp.map(x => x.text).join(' '), /^[A-Z]/);
      assert.equal(cur.answers.length, 4);
      await ctx.close();
    });
    await check('Đọc to: câu Toán vẫn đọc bằng giọng Việt như cũ (máy có cả giọng Anh)', async () => {
      const { ctx, page } = await fresh('vi');
      await play(page, 'mau-1-abcd', 'tug');
      await page.waitForSelector('.tug-question h2 .hmv-dt-btn', { timeout: 8000 });
      await page.evaluate(() => { hmvDocTo.stop(); window.__spoken.length = 0; });
      const want = await page.evaluate(() => hmvDocTo._test.build());
      await page.click('.tug-question h2 .hmv-dt-btn');
      await page.waitForFunction(() => window.__spoken.length > 0 && hmvDocTo.state().state === 'idle', null, { timeout: 10000 });
      const sp = await page.evaluate(() => window.__spoken.slice());
      assert.ok(sp.every(x => /Microsoft An/.test(x.voice) && x.lang === 'vi-VN'), JSON.stringify(sp));
      assert.equal(sp.map(x => x.text).join(' '), want);
      await ctx.close();
    });
    await check('Cài đặt đọc to báo giọng tiếng Anh đang dùng', async () => {
      const { ctx, page } = await fresh('vi');
      await page.evaluate(() => hmvTroLyAI.open('setup')); await page.waitForSelector('#troLyAI .dt-card');
      assert.match(await page.textContent('#troLyAI .dt-card'), /Câu tiếng Anh \(môn Tiếng Anh\) đọc bằng giọng tiếng Anh của máy: Microsoft David/);
      await ctx.close();
    });
    await check('Bảng con: câu tiếng Anh gửi kèm quy tắc chấm đúng chính tả; câu Toán không có', async () => {
      const { ctx, page } = await fresh();
      const r = await page.evaluate(() => ({ en: hmvBangCon._isEnglishQ({ text: 'What colour is it?', answer: 'blue' }), sub: hmvBangCon._isEnglishQ({ text: 'Chọn từ: I ___ a student.', answer: 'am', subject: 'Tiếng Anh' }),
        toan: hmvBangCon._isEnglishQ({ text: '25 × 4 = ?', answer: '100' }), tv: hmvBangCon._isEnglishQ({ text: 'Trái nghĩa với "chăm chỉ"?', answer: 'lười biếng' }), tf: hmvBangCon._isEnglishQ({ text: '2 + 2 = 4', answer: 'true' }) }));
      assert.deepEqual(r, { en: true, sub: true, toan: false, tv: false, tf: false });
      await page.evaluate(() => { importStudentNames('Lê Văn An\nTrần Thị Bình'); openView('games'); gameSetup('bang-con'); });
      await page.waitForSelector('#bkNewQ');
      await page.fill('#bkNewQ', 'What colour is the sky?'); await page.fill('#bkNewA', 'blue'); await page.press('#bkNewA', 'Enter');
      await page.fill('#bkNewQ', '25 × 4 = ?'); await page.fill('#bkNewA', '100'); await page.press('#bkNewA', 'Enter');
      await page.waitForFunction(() => hmvBangCon.ownList().length === 2);
      await page.click('[data-bk="start"]'); await page.waitForSelector('#bkQ');
      const img = 'data:image/jpeg;base64,/9j/4AAQ';
      await page.evaluate(i => new Promise(ok => hmvBangCon.addPhoto(i, ok)), img);
      let call = await page.evaluate(() => window.__aiCalls[window.__aiCalls.length - 1].body.contents[0].parts[0].text);
      assert.match(call, /Đây là câu môn Tiếng Anh/); assert.match(call, /từng chữ cái/);
      await page.evaluate(() => { const s = hmvBangCon.state(); s.q = 1; });
      await page.evaluate(i => new Promise(ok => hmvBangCon.addPhoto(i, ok)), img);
      call = await page.evaluate(() => window.__aiCalls[window.__aiCalls.length - 1].body.contents[0].parts[0].text);
      assert.doesNotMatch(call, /Đây là câu môn Tiếng Anh/); assert.match(call, /7 và bảy/);
      await ctx.close();
    });
    await check('Bộ mẫu: có 3 bộ Tiếng Anh lớp 3, 4, 5, mỗi bộ 10 câu A–D hợp lệ, môn Tiếng Anh', async () => {
      const D = require(path.join(APP, 'bo-cau-hoi-mau.js'));
      assert.equal(D.version, 3);
      const en = D.sets.filter(s => s.subject === 'Tiếng Anh'); assert.deepEqual(en.map(s => s.id), ['mau-13-tieng-anh-lop-3', 'mau-14-tieng-anh-lop-4', 'mau-15-tieng-anh-lop-5']);
      en.forEach(s => { assert.equal(s.questions.length, 10); s.questions.forEach(q => { assert.equal(q.answers.length, 4); assert.equal(new Set(q.answers).size, 4); assert.ok(q.correct >= 0 && q.correct < 4); assert.equal(q.subject, 'Tiếng Anh'); }); });
      assert.equal(new Set(D.sets.map(s => s.id)).size, D.sets.length);
    });
    await check('Máy đã nạp bộ mẫu bản cũ: chỉ nạp thêm bộ Tiếng Anh, bộ mẫu cũ đã xóa không tự hiện lại', async () => {
      const { ctx, page } = await fresh(null, () => { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('hmv_demo_sets_v2', '1'); } });
      // Bộ Tiếng Anh vừa được nạp ở lần mở đầu; giả lập máy cũ: xóa một bộ Đạo đức và các bộ Tiếng Anh, bỏ cờ v3, tải lại.
      await page.evaluate(() => new Promise(ok => { const ids = ['mau-8-dao-duc-lop-1', 'mau-13-tieng-anh-lop-3', 'mau-14-tieng-anh-lop-4', 'mau-15-tieng-anh-lop-5']; const tx = audioDB.transaction('questionSets', 'readwrite'); ids.forEach(i => tx.objectStore('questionSets').delete(i)); tx.oncomplete = ok; }));
      await page.evaluate(() => { localStorage.removeItem('hmv_demo_sets_v3'); localStorage.setItem('hmv_demo_sets_v2', '1'); sessionStorage.setItem('__seeded', '1'); });
      await page.reload(); await page.waitForFunction(() => window.audioDB && (window.questionBankSets || []).some(s => s.id === 'mau-14-tieng-anh-lop-4'), null, { timeout: 15000 });
      const ids = await page.evaluate(() => questionBankSets.map(s => s.id));
      assert.ok(ids.includes('mau-13-tieng-anh-lop-3') && ids.includes('mau-15-tieng-anh-lop-5'));
      assert.ok(!ids.includes('mau-8-dao-duc-lop-1'), 'bộ Đạo đức đã xóa không được nạp lại');
      assert.ok(await page.evaluate(() => !!localStorage.getItem('hmv_demo_sets_v3')));
      await ctx.close();
    });
    await check('Không có lỗi JavaScript', async () => { assert.deepEqual(errors, []); });
  } finally {
    await browser.close(); srv.close();
    console.log('\n' + pass + '/' + (pass + failed.length) + ' đạt' + (failed.length ? ' · LỖI: ' + failed.join(' | ') : ''));
    process.exitCode = failed.length ? 1 : 0;
  }
})();
