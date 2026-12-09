'use strict';
// Bản 2.74: Bảng con thông minh – tạo câu hỏi nhanh ngay trong trò chơi (gõ tay, AI soạn giúp), chơi ngay, lưu vào Kho.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/bang-con-tao-cau.cjs
// Máy chủ tĩnh tại chỗ; AI là hàm giả trong trang, không gọi Gemini thật. Tên học sinh là tên giả.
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
  const fresh = async (width) => {
    const ctx = await browser.newContext({ viewport: { width: width || 1280, height: 900 } }); const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
    await page.goto(url); await page.waitForFunction(() => window.audioDB && window.hmvTroLyAI && window.hmvBangCon && document.getElementById('workspaceClass'), null, { timeout: 20000 });
    await page.evaluate(() => { localStorage.removeItem('hmv_bang_con_cfg'); importStudentNames('Lê Văn An\nTrần Thị Bình\nPhạm Chí'); });
    // AI giả: trả câu SHORT hoặc ABCD tùy lời dặn, ghi lại lời dặn để kiểm tra.
    await page.evaluate(() => {
      window.__aiCalls = []; window.__aiMode = 'ok';
      window.hmvAiFetch = (u, init) => {
        const body = init && init.body ? JSON.parse(init.body) : {}; window.__aiCalls.push(body);
        const res = (o, s) => Promise.resolve(new Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json' } }));
        if (window.__aiMode === 'nokey') return res({ ok: false, code: 'NO_KEY', message: 'Chưa có khóa Gemini. Hãy vào Trợ lý AI → Kết nối AI để dán khóa của thầy cô.' }, 503);
        const txt = JSON.stringify(body.contents || ''); const n = Number((txt.match(/Soạn đúng (\d+) câu/) || [])[1] || 3); const short = /kind \\"SHORT\\"\)\.|Tất cả là câu trả lời ngắn/.test(txt);
        const qs = []; for (let i = 1; i <= n; i++) qs.push(short ? { text: i + ' × 4 = ?', kind: 'SHORT', answers: [], correct: -1, answerText: String(i * 4), explanation: '', level: 'Mức 1' } : { text: 'Câu AI ' + i + ': ' + i + ' + 1 = ?', kind: 'ABCD', answers: [String(i + 1), String(i + 2), String(i + 3), String(i + 4)], correct: 0, answerText: '', explanation: '', level: 'Mức 1' });
        return res({ ok: true, text: JSON.stringify({ questions: qs }), model: 'gia' });
      };
    });
    await page.evaluate(() => { openView('games'); gameSetup('bang-con'); });
    await page.waitForSelector('#bkNewQ');
    return { ctx, page };
  };
  const own = page => page.evaluate(() => hmvBangCon.ownList().map(q => q.text + ' → ' + q.answer));
  const enter = async (page, sel) => { const n = await page.evaluate(() => hmvBangCon.ownList().length); await page.press(sel, 'Enter'); await page.waitForFunction(k => hmvBangCon.ownList().length > k, n, { timeout: 3000 }); };
  try {
    await check('Gõ nhanh: gõ câu hỏi, Enter sang ô đáp án, Enter nữa là thêm câu và quay về ô câu hỏi', async () => {
      const { ctx, page } = await fresh();
      await page.fill('#bkNewQ', '25 × 4 = ?'); await page.press('#bkNewQ', 'Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'bkNewA');
      await page.fill('#bkNewA', '100'); await enter(page, '#bkNewA');
      await page.fill('#bkNewQ', 'Trái nghĩa với "chăm chỉ" | là gì?'); await page.fill('#bkNewA', 'lười biếng'); await enter(page, '#bkNewA');
      assert.deepEqual(await own(page), ['25 × 4 = ? → 100', 'Trái nghĩa với "chăm chỉ" / là gì? → lười biếng']);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'bkNewQ');
      assert.match(await page.textContent('.bk-own'), /Câu tự tạo: 2 câu/);
      assert.match(await page.textContent('#games'), /Đang dùng: Câu hỏi tự nhập · 2 câu/);
      await ctx.close();
    });
    await check('Bấm Bắt đầu là chơi ngay các câu vừa tạo (chơi hết, không bị cắt theo Số câu)', async () => {
      const { ctx, page } = await fresh();
      await page.selectOption('#bkCount', '5');
      for (let i = 1; i <= 6; i++) { await page.fill('#bkNewQ', i + ' + ' + i + ' = ?'); await page.fill('#bkNewA', String(2 * i)); await enter(page, '#bkNewA'); }
      await page.click('[data-bk="start"]'); await page.waitForSelector('#bkQ');
      assert.equal(await page.textContent('#bkQ'), '1 + 1 = ?');
      assert.equal(await page.textContent('#bkNo'), 'Câu 1/6');
      await ctx.close();
    });
    await check('Xóa một câu bằng nút ✕, Xóa hết thì quay về bộ trong Kho', async () => {
      const { ctx, page } = await fresh();
      for (const q of ['A?', 'B?', 'C?']) { await page.fill('#bkNewQ', q); await page.fill('#bkNewA', 'x'); await enter(page, '#bkNewA'); }
      await page.click('[data-bk-del="1"]'); assert.deepEqual(await own(page), ['A? → x', 'C? → x']);
      await page.click('[data-bk="clear"]'); assert.deepEqual(await own(page), []);
      assert.doesNotMatch(await page.textContent('#games'), /Câu hỏi tự nhập/);
      await ctx.close();
    });
    await check('Kiểu A–B–C–D: gõ câu với 4 phương án và chữ đúng, chơi hiện 4 phương án', async () => {
      const { ctx, page } = await fresh();
      await page.selectOption('#bkMode', 'abcd'); await page.waitForSelector('#bkNewA3');
      await page.fill('#bkNewQ', '3 + 4 = ?'); for (const [i, v] of ['6', '7', '8', '9'].entries()) await page.fill('#bkNewA' + i, v);
      await page.selectOption('#bkNewC', '1'); await page.click('[data-bk="add"]');
      await page.fill('#bkNewQ', 'Thủ đô Việt Nam?'); await page.fill('#bkNewA0', 'Huế'); await page.fill('#bkNewA1', 'Hà Nội'); await page.selectOption('#bkNewC', '1'); await enter(page, '#bkNewA1');
      assert.deepEqual(await own(page), ['3 + 4 = ? → 7', 'Thủ đô Việt Nam? → Hà Nội']);
      await page.click('[data-bk="start"]'); await page.waitForSelector('#bkQ');
      assert.equal(await page.locator('.bk-opt').count(), 4);
      await ctx.close();
    });
    await check('AI soạn giúp (Viết đáp án): gửi đúng lớp, môn, bài, kiểu câu ngắn; câu AI vào danh sách', async () => {
      const { ctx, page } = await fresh();
      await page.click('[data-bk="tab"][data-tab="ai"]');
      await page.selectOption('#bkAiGrade', '4'); await page.selectOption('#bkAiSubject', 'Toán'); await page.fill('#bkAiTopic', 'Nhân với số có một chữ số'); await page.selectOption('#bkAiCount', '5');
      await page.click('[data-bk="ai"]'); await page.waitForFunction(() => hmvBangCon.ownList().length === 5);
      const sent = JSON.stringify(await page.evaluate(() => window.__aiCalls[0].contents));
      assert.match(sent, /lớp 4, môn Toán, bài\/chủ đề: Nhân với số có một chữ số/); assert.match(sent, /SHORT/); assert.match(sent, /bảng con/);
      assert.deepEqual((await own(page)).slice(0, 2), ['1 × 4 = ? → 4', '2 × 4 = ? → 8']);
      assert.match(await page.textContent('.bk-note'), /AI đã soạn 5 câu/);
      await ctx.close();
    });
    await check('AI soạn giúp (A–B–C–D): xin câu trắc nghiệm, giữ 4 phương án', async () => {
      const { ctx, page } = await fresh();
      await page.selectOption('#bkMode', 'abcd'); await page.click('[data-bk="tab"][data-tab="ai"]');
      await page.fill('#bkAiTopic', 'Cộng trong phạm vi 10'); await page.selectOption('#bkAiCount', '3');
      await page.click('[data-bk="ai"]'); await page.waitForFunction(() => hmvBangCon.ownList().length === 3);
      assert.match(JSON.stringify(await page.evaluate(() => window.__aiCalls[0].contents)), /ABCD/);
      assert.ok(await page.evaluate(() => hmvBangCon.ownList().every(q => q.options && q.options.length === 4 && q.correct >= 0)));
      await ctx.close();
    });
    await check('Chưa có khóa Gemini: báo rõ, có nút Kết nối Gemini; thiếu chủ đề thì nhắc', async () => {
      const { ctx, page } = await fresh();
      await page.click('[data-bk="tab"][data-tab="ai"]'); await page.click('[data-bk="ai"]');
      assert.match(await page.textContent('.bk-note.bad'), /bài hoặc chủ đề/);
      await page.evaluate(() => { window.__aiMode = 'nokey'; }); await page.fill('#bkAiTopic', 'Phân số');
      await page.click('[data-bk="ai"]'); await page.waitForSelector('[data-bk="aikey"]');
      assert.match(await page.textContent('.bk-note.bad'), /Chưa có khóa Gemini/);
      await ctx.close();
    });
    await check('Lưu vào Kho: thành một bộ trong Kho câu hỏi (IndexedDB), dùng được ở trò khác', async () => {
      const { ctx, page } = await fresh();
      await page.click('[data-bk="tab"][data-tab="ai"]'); await page.fill('#bkAiTopic', 'Bảng nhân 4'); await page.click('[data-bk="ai"]');
      await page.waitForFunction(() => hmvBangCon.ownList().length === 5);
      await page.click('[data-bk="tab"][data-tab="type"]'); await page.fill('#bkNewQ', 'Mười hai chia ba?'); await page.fill('#bkNewA', '4'); await enter(page, '#bkNewA');
      await page.fill('#bkSetName', 'Toán 4 · Bảng nhân 4 (thử)'); await page.click('[data-bk="save"]');
      await page.waitForFunction(() => (window.questionBankSets || []).some(s => s.name === 'Toán 4 · Bảng nhân 4 (thử)'));
      const set = await page.evaluate(() => new Promise(ok => { const r = audioDB.transaction('questionSets').objectStore('questionSets').getAll(); r.onsuccess = () => ok(r.result.find(s => s.name === 'Toán 4 · Bảng nhân 4 (thử)')); }));
      assert.equal(set.questions.length, 6); assert.equal(set.grade, 'Lớp 4');
      assert.equal(set.questions[0].kind, 'SHORT'); assert.equal(set.questions[0].correctAnswer, '4'); assert.equal(set.questions[5].text, 'Mười hai chia ba?');
      assert.match(await page.textContent('.bk-own'), /Đã lưu bộ/);
      await ctx.close();
    });
    await check('Đang chơi: ＋ Câu mới → Thêm và chiếu ngay; cuối buổi lưu câu vừa thêm vào Kho', async () => {
      const { ctx, page } = await fresh();
      for (const q of ['Một?', 'Hai?']) { await page.fill('#bkNewQ', q); await page.fill('#bkNewA', 'x'); await enter(page, '#bkNewA'); }
      await page.click('[data-bk="start"]'); await page.waitForSelector('#bkQ');
      await page.click('[data-bk="newq"]'); await page.fill('#bkMidQ', '9 × 9 = ?'); await page.fill('#bkMidA', '81'); await page.click('[data-bk="midnow"]');
      assert.equal(await page.textContent('#bkQ'), '9 × 9 = ?'); assert.equal(await page.textContent('#bkNo'), 'Câu 2/3');
      assert.equal(await page.locator('#bkAddBox .bk-add').count(), 0);
      await page.click('[data-bk="newq"]'); await page.fill('#bkMidQ', '7 × 8 = ?'); await page.fill('#bkMidA', '56'); await page.press('#bkMidA', 'Enter');
      assert.equal(await page.textContent('#bkNo'), 'Câu 2/4');
      await page.evaluate(() => { const s = hmvBangCon.state(); s.q = s.questions.length - 1; }); await page.click('#bkNext');
      await page.waitForSelector('[data-bk="saveadded"]'); assert.match(await page.textContent('[data-bk="saveadded"]'), /Lưu 2 câu/);
      await page.click('[data-bk="saveadded"]');
      await page.waitForFunction(() => (window.questionBankSets || []).some(s => /câu thêm/.test(s.name) && s.questions.length === 2));
      await ctx.close();
    });
    await check('AI soạn giúp: chọn tiết từ PPCT Hub → điền Lớp, Môn, Bài', async () => {
      const { ctx, page } = await fresh();
      await page.route('https://jxadtcyteinalzketfbh.supabase.co/**', route => { const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }; if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h }); return route.fulfill({ status: 200, headers: Object.assign({ 'Content-Type': 'application/json' }, h), body: JSON.stringify(route.request().url().includes('ppct_kho_chung_tiet') ? [{ school_year: '2026-2027', chu_de: 'Đọc', bai: 'Bài 3. Anh em sinh đôi', tuan: 2, hoc_ki: 1, tiet_ppct: 5, ten_tiet: '' }] : {}) }); });
      await page.click('[data-bk="tab"][data-tab="ai"]'); await page.selectOption('#bkAiSubject', 'Tiếng Việt'); await page.click('[data-bk="ppct"]');
      await page.waitForSelector('#phModal [data-ph-i="0"]'); await page.check('#phModal [data-ph-i="0"]'); await page.click('#phUse');
      await page.waitForSelector('#phModal', { state: 'detached' });
      assert.match(await page.inputValue('#bkAiTopic'), /Anh em sinh đôi/); assert.equal(await page.inputValue('#bkAiSubject'), 'Tiếng Việt');
      await page.click('[data-bk="ai"]'); await page.waitForFunction(() => hmvBangCon.ownList().length > 0);
      assert.match(JSON.stringify(await page.evaluate(() => window.__aiCalls.at(-1).contents)), /môn Tiếng Việt, bài\/chủ đề: Bài 3. Anh em sinh đôi/);
      await ctx.close();
    });
    await check('Dán nhiều câu một lúc vẫn dùng được, gộp với câu gõ nhanh', async () => {
      const { ctx, page } = await fresh();
      await page.fill('#bkNewQ', 'Gõ tay?'); await page.fill('#bkNewA', '1'); await enter(page, '#bkNewA');
      await page.click('.bk-form summary'); await page.fill('#bkOwn', 'Gõ tay? | 1\n2 + 2 = ? | 4\n3 + 3 = ? | 6'); await page.click('[data-bk="paste"]');
      assert.deepEqual(await own(page), ['Gõ tay? → 1', '2 + 2 = ? → 4', '3 + 3 = ? → 6']);
      await ctx.close();
    });
    await check('Điện thoại 390px: khung tạo câu hỏi không tràn ngang', async () => {
      const { ctx, page } = await fresh(390);
      await page.click('[data-bk="tab"][data-tab="ai"]');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'tràn ngang ở tab AI');
      await page.click('[data-bk="tab"][data-tab="type"]'); await page.selectOption('#bkMode', 'abcd');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'tràn ngang ở A–D');
      await ctx.close();
    });
    if (process.env.HMV_SHOTS) { const { ctx, page } = await fresh(1280); await page.fill('#bkNewQ', '25 × 4 = ?'); await page.fill('#bkNewA', '100'); await enter(page, '#bkNewA'); await page.click('[data-bk="tab"][data-tab="ai"]'); await page.fill('#bkAiTopic', 'Nhân với số có một chữ số'); await page.click('[data-bk="ai"]'); await page.waitForFunction(() => hmvBangCon.ownList().length > 3); await page.locator('#bkOwn').evaluate(e => e.closest('.bk-box').scrollIntoView()); await page.screenshot({ path: process.env.HMV_SHOTS + '/bang-con-tao-cau.png', fullPage: false }); await page.click('[data-bk="start"]'); await page.click('[data-bk="newq"]'); await page.screenshot({ path: process.env.HMV_SHOTS + '/bang-con-cau-moi.png' }); await ctx.close(); }
    await check('không lỗi JavaScript', async () => assert.deepEqual(errors, []));
  } finally { await browser.close(); srv.close(); }
  console.log('\n' + pass + '/' + (pass + failed.length) + ' đạt'); process.exit(failed.length ? 1 : 0);
})();
