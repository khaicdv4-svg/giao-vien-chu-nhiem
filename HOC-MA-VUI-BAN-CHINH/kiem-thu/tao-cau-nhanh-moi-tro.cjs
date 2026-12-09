'use strict';
// Bản 2.75: "⚙ Câu hỏi" của mọi trò chơi có thêm Gõ nhanh và AI soạn giúp → xem trước → Chơi ngay, lưu Kho tùy chọn.
// Chạy: NODE_PATH=/duong/dan/node_modules node HOC-MA-VUI-BAN-CHINH/kiem-thu/tao-cau-nhanh-moi-tro.cjs
// Máy chủ tĩnh tại chỗ; AI là hàm giả trong trang, không gọi Gemini thật. Tên học sinh là tên giả.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const { chromium } = require('playwright'); const APP = path.join(__dirname, '../app');
let pass = 0; const failed = []; async function check(n, f) { try { await f(); pass++; console.log('✓ ' + n); } catch (e) { failed.push(n); console.log('✗ ' + n + ' — ' + e.message.split('\n')[0]); } }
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
    await page.goto(url); await page.waitForFunction(() => window.audioDB && window.hmvTroLyAI && window.hmvC6Open && window.hmvGames && document.getElementById('workspaceClass'), null, { timeout: 20000 });
    await page.evaluate(() => {
      localStorage.removeItem('hmv_c6_game_question_selection_v1'); importStudentNames('Lê Văn An\nTrần Thị Bình\nPhạm Chí\nĐỗ Dung');
      window.__aiCalls = []; window.__aiMode = 'ok';
      window.hmvAiFetch = (u, init) => {
        const body = init && init.body ? JSON.parse(init.body) : {}; window.__aiCalls.push(body);
        const res = (o, s) => Promise.resolve(new Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json' } }));
        if (window.__aiMode === 'nokey') return res({ ok: false, code: 'NO_KEY', message: 'Chưa có khóa Gemini. Hãy vào Trợ lý AI → Kết nối AI để dán khóa của thầy cô.' }, 503);
        const txt = JSON.stringify(body.contents || ''); const n = Number((txt.match(/Soạn đúng (\d+) câu/) || [])[1] || 3); const tf = /Tất cả là câu Đúng\/Sai/.test(txt);
        const qs = []; for (let i = 1; i <= n; i++) qs.push(tf ? { text: 'Mệnh đề AI ' + i + ': ' + i + ' là số ' + (i % 2 ? 'lẻ' : 'chẵn') + '.', kind: 'TRUEFALSE', answers: ['Đúng', 'Sai'], correct: 0, answerText: '', explanation: '', level: 'Mức 1' } : { text: 'Câu AI ' + i + ': ' + i + ' + 1 = ?', kind: 'ABCD', answers: [String(i + 1), String(i + 2), String(i + 3), String(i + 4)], correct: 0, answerText: '', explanation: '', level: 'Mức 1' });
        return res({ ok: true, text: JSON.stringify({ questions: qs }), model: 'gia' });
      };
      openView('games');
    });
    return { ctx, page };
  };
  const openGame = async (page, t) => { await page.evaluate(t => { const tilt = document.getElementById('tiltSetupModal'); if (tilt) tilt.remove(); gameSetup(t); }, t); await page.waitForTimeout(250); };
  const gear = async page => { await page.evaluate(() => hmvC6Open('type')); await page.waitForSelector('#c6QuestionModal #c6QText'); };
  const typeQ = async (page, text, kind, optsList, key) => {
    await page.selectOption('#c6QKind', kind);
    await page.fill('#c6QText', text);
    if (kind === 'ABCD') for (let i = 0; i < 4; i++) await page.fill('#c6QOpt' + i, optsList[i]);
    await page.selectOption('#c6QKey', String(key));
    await page.press(kind === 'ABCD' ? '#c6QOpt3' : '#c6QText', 'Enter');
  };
  try {
    const { ctx, page } = await fresh();
    const games = await page.evaluate(() => hmvGames.bankGames().map(g => g.type));
    console.log('Các trò dùng Kho: ' + games.join(', '));
    for (const t of games) {
      await check('Gõ nhanh 2 câu → ▶ Chơi ngay: trò "' + t + '" dùng đúng câu vừa gõ', async () => {
        await openGame(page, t);
        assert.equal(await page.locator('#games .c6-question-gear').count() > 0 || t === 'head-tilt', true, 'không thấy nút ⚙ Câu hỏi');
        await gear(page);
        const tf = await page.inputValue('#c6QKind') === 'TRUEFALSE';
        if (tf) { await typeQ(page, 'Số 12 là số chẵn ' + t + '.', 'TRUEFALSE', null, 0); await typeQ(page, 'Số 7 là số chẵn ' + t + '.', 'TRUEFALSE', null, 1); }
        else { await typeQ(page, '3 + 4 = ? (' + t + ')', 'ABCD', ['6', '7', '8', '9'], 1); await typeQ(page, '10 − 2 = ? (' + t + ')', 'ABCD', ['8', '7', '12', '6'], 0); }
        assert.equal(await page.locator('#c6Preview .c6-row.valid').count(), 2, 'phải có 2 câu hợp lệ trong xem trước');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'c6QText');
        await page.click('#c6SavePlay'); await page.waitForTimeout(400);
        assert.equal(await page.locator('#c6QuestionModal').count(), 0, 'hộp phải đóng');
        const list = await page.evaluate(t => (hmvC6QuestionsForGame(t) || []).map(q => q.text), t);
        assert.equal(list.length, 2); assert.match(list[0], new RegExp(tf ? 'Số 12' : '3 \\+ 4'));
        assert.equal(await page.evaluate(t => (window.classroomGame || {}).type, t), t);
        assert.ok(!(await page.evaluate(t => (questionBankSets || []).some(s => (s.questions || []).some(q => (q.text || '').includes('(' + t + ')') || (q.text || '').includes('chẵn ' + t))), t)), 'không tích Lưu thì không được ghi vào Kho');
      });
    }
    await check('Thiếu phương án thì báo, không thêm câu', async () => {
      await openGame(page, 'tug'); await gear(page);
      await page.fill('#c6QText', 'Câu thiếu?'); await page.fill('#c6QOpt0', '1'); await page.press('#c6QOpt0', 'Enter');
      assert.match(await page.textContent('#c6Status'), /phương án B/); assert.equal(await page.locator('#c6Preview .c6-row').count(), 0);
      await page.click('#c6QuestionModal [data-close]');
    });
    await check('AI soạn giúp: gửi đúng lớp, môn, bài, dạng; câu AI vào xem trước; Quiz Nghiêng Đầu tự xin Đúng/Sai', async () => {
      await openGame(page, 'millionaire'); await gear(page); await page.click('[data-tab="ai"]');
      await page.selectOption('#c6Grade', 'Lớp 3'); await page.fill('#c6Subject', 'Toán'); await page.fill('#c6Topic', 'Bảng nhân 6'); await page.selectOption('#c6AiCount', '5');
      await page.click('#c6AiGo'); await page.waitForFunction(() => document.querySelectorAll('#c6Preview .c6-row.valid').length === 5);
      const sent = JSON.stringify(await page.evaluate(() => window.__aiCalls.at(-1).contents));
      assert.match(sent, /lớp 3, môn Toán, bài\/chủ đề: Bảng nhân 6/); assert.match(sent, /ABCD/); assert.match(sent, /Chinh phục tri thức/);
      assert.match(await page.textContent('#c6AiNote'), /AI đã soạn 5 câu/);
      await page.click('#c6QuestionModal [data-close]');
      await openGame(page, 'head-tilt'); await gear(page); await page.click('[data-tab="ai"]');
      assert.equal(await page.inputValue('#c6AiKind'), 'TRUEFALSE');
      await page.fill('#c6Topic', 'Số chẵn, số lẻ'); await page.click('#c6AiGo'); await page.waitForFunction(() => document.querySelectorAll('#c6Preview .c6-row.valid').length === 10);
      await page.click('#c6QuestionModal [data-close]');
    });
    await check('AI: chưa gõ bài thì nhắc; chưa có khóa Gemini thì có nút Kết nối Gemini', async () => {
      await openGame(page, 'tug'); await gear(page); await page.click('[data-tab="ai"]');
      await page.click('#c6AiGo'); assert.match(await page.textContent('#c6AiNote'), /Bài\/chủ đề/);
      await page.evaluate(() => { window.__aiMode = 'nokey'; }); await page.fill('#c6Topic', 'Phân số');
      await page.click('#c6AiGo'); await page.waitForSelector('#c6AiNote .btn');
      assert.match(await page.textContent('#c6AiNote'), /Chưa có khóa Gemini/);
      await page.evaluate(() => { window.__aiMode = 'ok'; }); await page.click('#c6QuestionModal [data-close]');
    });
    await check('Tích "lưu luôn" rồi Chơi ngay: thành bộ mới trong Kho, trò dùng bộ đó', async () => {
      await openGame(page, 'balloon'); await gear(page);
      await page.fill('#c6Topic', 'Ôn cộng trừ');
      await typeQ(page, '5 + 5 = ?', 'ABCD', ['10', '11', '9', '55'], 0);
      await page.check('#c6SaveToBank'); await page.click('#c6SavePlay');
      await page.waitForFunction(() => (questionBankSets || []).some(s => s.topic === 'Ôn cộng trừ'));
      const n = await page.evaluate(() => new Promise(ok => { const r = audioDB.transaction('questionSets').objectStore('questionSets').getAll(); r.onsuccess = () => ok(r.result.filter(s => s.topic === 'Ôn cộng trừ').length); }));
      assert.equal(n, 1);
      assert.match(await page.evaluate(() => hmvC6Selection('balloon').name), /Ôn cộng trừ/);
    });
    await check('Hộp "📚 Chọn bộ câu hỏi" có nút ⚡ Tạo câu hỏi nhanh, mở đúng thẻ Gõ nhanh', async () => {
      await openGame(page, 'race'); await page.evaluate(() => hmvChonBo.open('race'));
      await page.click('#hmvPickOverlay [data-pick-quick]'); await page.waitForSelector('#c6QuestionModal [data-pane="type"]:not([hidden])');
      assert.equal(await page.locator('#hmvPickOverlay').count(), 0);
      await page.click('#c6QuestionModal [data-close]');
    });
    await ctx.close();
    await check('Điện thoại 390px: hộp tạo câu hỏi không tràn ngang', async () => {
      const { ctx, page } = await fresh(390);
      await openGame(page, 'tug'); await gear(page);
      const fits = () => page.evaluate(() => { const c = document.querySelector('.c6-card'); return c.scrollWidth <= c.clientWidth + 1; });
      assert.ok(await fits(), 'tràn ở Gõ nhanh'); await page.click('[data-tab="ai"]'); assert.ok(await fits(), 'tràn ở AI');
      if (process.env.HMV_SHOTS) await page.screenshot({ path: process.env.HMV_SHOTS + '/c6-390.png' });
      await ctx.close();
    });
    if (process.env.HMV_SHOTS) { const { ctx, page } = await fresh(1280); await openGame(page, 'tug'); await gear(page); await typeQ(page, '3 + 4 = ?', 'ABCD', ['6', '7', '8', '9'], 1); await page.screenshot({ path: process.env.HMV_SHOTS + '/c6-go-nhanh.png' }); await page.click('[data-tab="ai"]'); await page.fill('#c6Topic', 'Bảng nhân 6'); await page.click('#c6AiGo'); await page.waitForTimeout(500); await page.screenshot({ path: process.env.HMV_SHOTS + '/c6-ai.png' }); await ctx.close(); }
    await check('không lỗi JavaScript', async () => assert.deepEqual(errors, []));
  } finally { await browser.close(); srv.close(); }
  console.log('\n' + pass + '/' + (pass + failed.length) + ' đạt'); process.exit(failed.length ? 1 : 0);
})();
