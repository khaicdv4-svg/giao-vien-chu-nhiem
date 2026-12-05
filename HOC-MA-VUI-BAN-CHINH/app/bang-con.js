/* 2.66 · Trò chơi "Bảng con thông minh"
 * Học sinh viết đáp án lên bảng con (góc trên ghi SỐ THẺ, giống số thẻ Chế độ giấy), giơ lên.
 * Giáo viên chụp lớp bằng webcam hoặc điện thoại; AI (Gemini) đọc từng bảng, đối chiếu đáp án và chấm.
 * Giáo viên bấm vào tên để sửa kết quả trước khi chốt. Ảnh chỉ gửi cho AI để đọc, không lưu lại.
 */
(function () {
  'use strict';
  var doc = document, win = window, TYPE = 'bang-con', SKEY = 'hmv_bang_con_cfg';
  var cfg = read(SKEY, { own: '', count: '10', mode: 'text' });
  var LET = ['A', 'B', 'C', 'D'];
  function abcd() { return cfg.mode === 'abcd'; }
  var S = null, stream = null, busy = 0;

  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(t) { if (typeof win.showToast === 'function') win.showToast(t); }
  function games() { return doc.getElementById('games'); }
  function game() { return win.classroomGame || {}; }
  function className() { try { var w = typeof win.getCurrentClassContext === 'function' ? win.getCurrentClassContext() || {} : {}; if (typeof win.formatClassName === 'function' && w.classId) return win.formatClassName(w); return w.classId ? 'Lớp ' + w.classId : 'Lớp'; } catch (e) { return 'Lớp'; } }
  function roster() { try { if (win.hmvCheDoGiay && typeof win.hmvCheDoGiay.roster === 'function') return win.hmvCheDoGiay.roster(); } catch (e) {} return []; }
  function byNo(no) { var r = S ? S.roster : roster(); for (var i = 0; i < r.length; i++) if (r[i].no === no) return r[i]; return null; }

  /* ---------- Câu hỏi ---------- */
  function fromBank(q) {
    if (!q) return null;
    var text = String(q.text || q.question || '').trim(), ans = '';
    if (Array.isArray(q.answers) && Number.isInteger(Number(q.correct)) && q.answers[Number(q.correct)] != null) ans = String(q.answers[Number(q.correct)]).trim();
    else if (q.answer != null) ans = String(q.answer).trim();
    if (!text || !ans) return null;
    if (/^(đúng|sai|true|false)$/i.test(ans) && Array.isArray(q.answers) && q.answers.length === 2) text += ' (viết Đúng hoặc Sai)';
    var opts = Array.isArray(q.answers) && q.answers.length >= 2 && q.answers.length <= 4 && Number.isInteger(Number(q.correct)) ? q.answers.map(String) : null;
    return { text: text, answer: ans, image: q.image || q.img || '', options: opts, correct: opts ? Number(q.correct) : -1 };
  }
  function ownList() {
    return String(cfg.own || '').split(/\r?\n/).map(function (l) {
      var p = l.split('|'); if (p.length < 2) return null;
      var t = p[0].trim(), last = p[p.length - 1].trim().toUpperCase();
      /* Dạng trắc nghiệm: Câu hỏi | 6 | 7 | 8 | 9 | B (2–4 phương án, cuối cùng là chữ cái đúng) */
      if (p.length >= 4 && p.length <= 6 && /^[A-D]$/.test(last) && LET.indexOf(last) < p.length - 2) {
        var opts = p.slice(1, -1).map(function (x) { return x.trim().replace(/^[A-D][.)]\s*/i, ''); });
        if (t && opts.every(Boolean)) return { text: t, answer: opts[LET.indexOf(last)], options: opts, correct: LET.indexOf(last) };
      }
      var a = p.slice(1).join('|').trim(); return t && a ? { text: t, answer: a, options: null, correct: -1 } : null;
    }).filter(Boolean);
  }
  function source() {
    var keep = function (q) { return !abcd() || (q.options && q.correct >= 0); };
    var own = ownList().filter(keep); if (own.length) return { list: own, name: 'Câu hỏi tự nhập' };
    var conv = function (l) { return (l || []).map(fromBank).filter(Boolean).filter(keep); };
    var picked = typeof win.hmvC6QuestionsForGame === 'function' ? win.hmvC6QuestionsForGame(TYPE) : null;
    if (picked && conv(picked).length) return { list: conv(picked), name: (typeof win.hmvC6SelectionName === 'function' && win.hmvC6SelectionName(TYPE)) || 'Bộ câu hỏi đã chọn' };
    var sets = Array.isArray(win.questionBankSets) ? win.questionBankSets : [], mine = sets.filter(function (s) { return !/^mau-\d/.test(String(s.id)); }), demo = sets.filter(function (s) { return /^mau-\d/.test(String(s.id)); });
    var order = mine.concat(demo);
    for (var i = 0; i < order.length; i++) { var l = conv(order[i].questions); if (l.length >= 3) return { list: l, name: order[i].name || order[i].setTitle || 'Bộ câu hỏi' }; }
    return { list: conv(win.questionData), name: 'Câu hỏi hiện tại' };
  }

  /* ---------- Ảnh ---------- */
  function shrink(src, maxSide) {
    var w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height, k = Math.min(1, maxSide / Math.max(w, h));
    var c = doc.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  }
  function fileToData(file) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () { try { ok(shrink(im, 2000)); } catch (e) { bad(e); } URL.revokeObjectURL(url); };
      im.onerror = function () { URL.revokeObjectURL(url); bad(new Error('img')); };
      im.src = url;
    });
  }

  /* ---------- AI đọc bảng con ---------- */
  function askAi(dataUrl, q) {
    var f = win.hmvAiFetch || win.fetch;
    var list = S.roster.map(function (s) { return s.no + '. ' + s.name; }).join('\n');
    var body = {
      tier: 'quality', thinking: 'low', json: true, temperature: 0.1, maxOutputTokens: 4096, timeoutMs: 60000,
      system: 'Bạn là trợ lý chấm bài cho giáo viên tiểu học Việt Nam. Bạn đọc chữ viết tay trên bảng con của học sinh trong ảnh chụp lớp học. Chỉ ghi những gì thật sự đọc được, không đoán bừa.',
      schema: { type: 'ARRAY', items: { type: 'OBJECT', properties: { no: { type: 'INTEGER' }, read: { type: 'STRING' }, ok: { type: 'BOOLEAN' }, sure: { type: 'BOOLEAN' } }, required: ['no', 'read', 'ok', 'sure'] } },
      contents: [{ role: 'user', parts: [
        { text: 'Ảnh chụp học sinh giơ bảng con. Mỗi bảng có SỐ THẺ của học sinh ở góc trên (có thể khoanh tròn) và câu trả lời viết to ở giữa.\n'
          + (abcd() ? 'Học sinh chỉ viết MỘT chữ cái in hoa A, B, C hoặc D. "read" chỉ ghi đúng một chữ cái đó (nếu không phải A–D thì ghi nguyên văn). Chú ý phân biệt B với 8, D với O/0, C với G.\nĐáp án đúng: ' + LET[q.correct] + '\n' : 'Câu hỏi: ' + q.text + '\nĐáp án đúng: ' + q.answer + '\n')
          + '\nDanh sách học sinh (số thẻ. tên):\n' + list + '\n\n'
          + 'Với mỗi bảng con nhìn thấy, trả về một phần tử: "no" là số thẻ đọc được (nếu không có số mà có tên thì dùng số thẻ của tên đó); "read" là câu trả lời đọc được, ghi đúng như học sinh viết; '
          + '"ok" là true nếu câu trả lời đúng ý đáp án (chấp nhận cách viết tương đương như 7 và bảy, khác hoa thường, thiếu dấu câu; với phép tính phải đúng kết quả); "sure" là false nếu chữ mờ, bị che hoặc không chắc số thẻ. '
          + 'Bỏ qua bảng không đọc được số thẻ lẫn tên. Không bịa thêm học sinh không có trong ảnh.' },
        { inlineData: { mimeType: 'image/jpeg', data: dataUrl.split(',')[1] } }
      ] }]
    };
    return f('./api/ai/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) { var e = new Error((j && j.message) || 'AI chưa trả lời'); e.code = j && j.code; throw e; }
        var arr = JSON.parse(String(j.text || '[]').replace(/^```(json)?|```$/g, '').trim());
        return Array.isArray(arr) ? arr : [];
      });
  }
  function addPhoto(dataUrl, cb, from) {
    if (!S || S.phase !== 'answer') { if (cb) cb(false, 0, 'Máy chiếu không còn ở câu hỏi này'); return; }
    var qi = S.q, q = S.questions[qi], ph = { url: dataUrl, state: 'wait', n: 0, from: from || '' };
    S.photos[qi] = S.photos[qi] || []; S.photos[qi].push(ph); busy++; paint();
    askAi(dataUrl, q).then(function (arr) {
      var res = S.res[qi] = S.res[qi] || {}, n = 0;
      arr.forEach(function (x) {
        var no = Number(x && x.no), st = byNo(no); if (!st) return;
        var old = res[no]; if (old && old.by === 'gv') return;
        if (old && old.sure && x.sure === false) return;
        var rd = String(x.read || '').trim().slice(0, 60), ok = !!x.ok;
        if (abcd()) { var L = rd.toUpperCase().replace(/[^A-D]/g, ''); if (L.length === 1) rd = L; ok = rd === LET[q.correct]; }
        res[no] = { read: rd, ok: ok, sure: x.sure !== false, by: 'ai' }; n++;
      });
      ph.state = 'done'; ph.n = n; if (cb) cb(true, n);
    }).catch(function (e) {
      ph.state = 'err'; ph.err = /KEY|NO_KEY|configured/i.test(String(e && (e.code || e.message))) ? 'Chưa có khóa Gemini (vào Cài đặt AI)' : String(e && e.message || 'Lỗi AI').slice(0, 120); if (cb) cb(false, 0, ph.err);
    }).then(function () { busy--; if (S && S.q === qi) paint(); });
  }

  /* ---------- 2.66 · Điện thoại chụp, gửi ảnh về máy chiếu qua mã QR ----------
   * Dùng chung kênh Supabase Realtime của Chế độ giấy (rt-che-do-giay.js), phòng có mã ngẫu nhiên riêng.
   * Ảnh (đã thu nhỏ ~1600px) được chia thành nhiều phần nhỏ để gửi; máy chiếu ghép lại rồi cho AI đọc. Không lưu ảnh. */
  var link = null, linkCode = '', stateTimer = 0, phoneSeen = 0, inbox = {}, qrReady = null;
  function loadScript(src, test) {
    if (test()) return Promise.resolve();
    return new Promise(function (ok, bad) { var e = doc.createElement('script'); e.src = src; e.async = true; e.onload = function () { test() ? ok() : bad(new Error('load')); }; e.onerror = function () { bad(new Error('load')); }; doc.head.appendChild(e); });
  }
  function loadQr() { if (!qrReady) qrReady = loadScript('./qr-che-do-giay.js', function () { return typeof win.qrcode === 'function'; }).catch(function (e) { qrReady = null; throw e; }); return qrReady; }
  function phoneUrl() {
    var pub = location.protocol === 'https:' && !/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname);
    var base = pub ? location.href.replace(/[#?].*$/, '').replace(/[^\/]*$/, '') : 'https://giao-vien-chu-nhiem.vercel.app/';
    return base + 'chup-bang-con.html#' + linkCode;
  }
  function phoneOn() { return Date.now() - phoneSeen < 12000; }
  function pushState() {
    if (!link || !S) return;
    var q = S.questions[S.q];
    link.send('state', { phase: S.phase, q: S.q, n: S.questions.length, text: S.phase === 'answer' && q ? (q.text + (S.mode === 'abcd' && q.options ? '  ' + q.options.map(function (o, i) { return LET[i] + '. ' + o; }).join('  ') : '')).slice(0, 400) : '' });
  }
  function ensureLink() {
    if (link) return Promise.resolve(link);
    return loadScript('./rt-che-do-giay.js', function () { return !!win.HMVRT; }).then(function () {
      if (link) return link;
      try { linkCode = sessionStorage.getItem('hmv_bc_room') || ''; } catch (e) {}
      if (!/^[A-Z0-9]{6}$/.test(linkCode)) { linkCode = win.HMVRT.newCode(); try { sessionStorage.setItem('hmv_bc_room', linkCode); } catch (e) {} }
      link = win.HMVRT.join(linkCode, 'pc', onPhone, function () { paintLink(); if (link && link.status() === 'online') pushState(); });
      clearInterval(stateTimer); stateTimer = setInterval(function () { if (game().type !== TYPE || !S) { closeLink(); return; } pushState(); paintLink(); }, 3000);
      paintLink(); return link;
    });
  }
  function closeLink() { clearInterval(stateTimer); stateTimer = 0; if (link) { try { link.close(); } catch (e) {} } link = null; phoneSeen = 0; inbox = {}; }
  function onPhone(ev, p) {
    if (ev === 'hello' || ev === 'ping') { var was = phoneOn(); phoneSeen = Date.now(); if (ev === 'hello') pushState(); if (!was) paintLink(); return; }
    if (ev === 'img-begin') { phoneSeen = Date.now(); inbox[p.id] = { n: Number(p.n) || 0, q: p.q, parts: [], got: 0, t: Date.now() }; setTimeout(function () { var b = inbox[p.id]; if (b && b.got < b.n) { delete inbox[p.id]; link && link.send('img-fail', { id: p.id, msg: 'Ảnh gửi chưa đủ, chụp lại nhé' }); } }, 30000); return; }
    if (ev === 'img-part') {
      var b = inbox[p.id]; if (!b || b.parts[p.i] != null) return;
      b.parts[p.i] = String(p.d || ''); b.got++;
      if (b.got === b.n) {
        delete inbox[p.id];
        if (!S || S.phase !== 'answer' || S.q !== b.q) { link.send('img-fail', { id: p.id, msg: 'Máy chiếu đã sang câu khác' }); return; }
        addPhoto('data:image/jpeg;base64,' + b.parts.join(''), function (ok, n, msg) { if (link) link.send(ok ? 'img-ok' : 'img-fail', { id: p.id, n: n, msg: msg || '' }); }, 'phone');
      }
    }
  }
  function paintLink() {
    var on = phoneOn(), st = link ? link.status() : 'connecting';
    doc.querySelectorAll('[data-bc-link]').forEach(function (el) {
      el.className = 'bc-linkst' + (on ? ' on' : st === 'error' || st === 'offline' ? ' err' : '');
      el.textContent = on ? '📱 Điện thoại đã kết nối' : st === 'online' ? 'Chờ điện thoại quét mã…' : st === 'error' ? 'Lỗi kết nối máy chủ' : st === 'offline' ? 'Mất mạng – đang thử lại…' : 'Đang mở phòng…';
    });
    doc.querySelectorAll('[data-bc-code]').forEach(function (el) { el.textContent = linkCode; });
    doc.querySelectorAll('[data-bc-qr]').forEach(function (el) {
      if (!linkCode || el.dataset.code === linkCode) return;
      loadQr().then(function () { var q = win.qrcode(0, 'M'); q.addData(phoneUrl()); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); el.dataset.code = linkCode; }).catch(function () { el.textContent = 'Chưa tạo được mã QR (kiểm tra mạng).'; });
    });
  }
  function bigQr() {
    loadQr().then(function () {
      var o = doc.getElementById('bcQrBig'); if (o) { o.remove(); return; }
      var q = win.qrcode(0, 'M'); q.addData(phoneUrl()); q.make();
      o = doc.createElement('div'); o.id = 'bcQrBig';
      o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#0f172acc;display:grid;place-items:center;padding:20px';
      o.innerHTML = '<div style="background:#fff;color:#1e1b4b;border-radius:24px;padding:24px;text-align:center;max-width:520px;width:100%"><h3 style="margin:0 0 10px">📱 Quét mã bằng camera điện thoại</h3><div style="width:min(70vh,420px);margin:0 auto">' + q.createSvgTag({ cellSize: 10, margin: 2, scalable: true }) + '</div><p>Mã phòng <b style="font-size:24px;letter-spacing:.15em">' + linkCode + '</b></p><p data-bc-link></p><button class="btn color" type="button">Đóng</button></div>';
      o.onclick = function (e) { if (e.target === o || e.target.closest('button')) o.remove(); };
      doc.body.appendChild(o); paintLink();
    });
  }

  /* ---------- Camera máy tính ---------- */
  function openCam() {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { toast('Trình duyệt này không mở được camera. Hãy dùng nút Chọn ảnh.'); return; }
    navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: { ideal: 'environment' } }, audio: false }).then(function (s) {
      stopCam(); stream = s; paint();
    }).catch(function () { toast('Không mở được camera. Kiểm tra quyền camera hoặc dùng nút Chọn ảnh.'); });
  }
  function stopCam() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } }
  function snap() {
    var v = doc.getElementById('bcVideo'); if (!v || !v.videoWidth) { toast('Camera chưa sẵn sàng.'); return; }
    var fl = doc.getElementById('bcFlash'); if (fl) { fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); }
    addPhoto(shrink(v, 2000));
  }

  /* ---------- Giao diện ---------- */
  function css() {
    if (doc.getElementById('bcCss')) return;
    var st = doc.createElement('style'); st.id = 'bcCss';
    st.textContent = '.bc-game{color:#1e1b4b}.bc-box{background:#fff;border-radius:20px;padding:16px 18px;box-shadow:0 8px 24px #4c1d951a;margin-bottom:14px}'
      + '.bc-stage{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(300px,1fr);gap:16px;align-items:start}'
      + '.bc-q{font-size:clamp(24px,2.6vw,38px);font-weight:850;line-height:1.25;margin:6px 0 10px}.bc-head{display:flex;justify-content:space-between;gap:10px;color:#6d28d9;font-weight:800}'
      + '.bc-ans{display:inline-block;background:#dcfce7;border:2px solid #22c55e;border-radius:12px;padding:4px 14px;font-weight:800;font-size:clamp(18px,1.8vw,26px);color:#14532d}'
      + '.bc-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:4px 0 12px}.bc-opt{display:flex;align-items:center;gap:12px;border:2px solid #ddd6fe;border-radius:16px;padding:10px 14px;background:#faf5ff;font-size:clamp(20px,2vw,30px);font-weight:700}'
      + '.bc-opt b{background:#6d28d9;color:#fff;border-radius:12px;width:1.8em;height:1.8em;display:grid;place-items:center}.bc-opt em{margin-left:auto;font-style:normal;color:#6d28d9}.bc-opt.right{background:#dcfce7;border-color:#22c55e}.bc-opt.right b{background:#16a34a}'
      + '.bc-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px}'
      + '.bc-cam{position:relative;margin-top:10px;border-radius:14px;overflow:hidden;background:#0f172a}.bc-cam video{width:100%;display:block;max-height:46vh;object-fit:contain}'
      + '#bcFlash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}#bcFlash.on{animation:bcFl .35s}@keyframes bcFl{0%{opacity:.9}100%{opacity:0}}'
      + '.bc-shots{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.bc-shot{position:relative;width:120px;border-radius:10px;overflow:hidden;border:2px solid #c4b5fd;font-size:12px;background:#f5f3ff}'
      + '.bc-shot img{width:100%;height:72px;object-fit:cover;display:block}.bc-shot span{display:block;padding:3px 6px;font-weight:700}.bc-shot.err{border-color:#f87171}.bc-shot.done{border-color:#22c55e}'
      + '.bc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}'
      + '.bc-st{display:flex;gap:6px;align-items:center;border:2px solid #e2e8f0;border-radius:12px;padding:6px 8px;background:#f8fafc;cursor:pointer;text-align:left;font:inherit;color:#334155;min-height:52px}'
      + '.bc-st i{font-style:normal;font-weight:800;background:#e2e8f0;border-radius:7px;padding:0 6px;font-size:13px}.bc-st .nm{font-weight:700;font-size:14px;line-height:1.15}.bc-st .rd{display:block;font-size:13px;font-weight:600;color:#475569}'
      + '.bc-st.ok{background:#dcfce7;border-color:#22c55e}.bc-st.ok i{background:#16a34a;color:#fff}.bc-st.bad{background:#fee2e2;border-color:#f87171}.bc-st.bad i{background:#dc2626;color:#fff}.bc-st.unsure{outline:3px dashed #f59e0b;outline-offset:-3px}'
      + '.bc-phone{display:grid;grid-template-columns:120px 1fr;gap:12px;align-items:center}.bc-phone .qr{width:120px;cursor:pointer}.bc-phone .qr svg{width:100%;height:auto;display:block}.bc-phone p{margin:4px 0}'
      + '.bc-linkst{font-weight:800;color:#b45309}.bc-linkst.on{color:#15803d}.bc-linkst.err{color:#b91c1c}'
      + '.bc-sum{display:flex;gap:14px;flex-wrap:wrap;font-weight:800;margin-bottom:10px}.bc-sum b{font-size:24px}.bc-tip{color:#64748b;font-size:14px;margin:6px 0 0}'
      + '.bc-form label{display:block;font-weight:700;margin:10px 0 4px}.bc-form textarea{width:100%;min-height:120px;border:2px solid #ddd6fe;border-radius:12px;padding:10px;font:inherit;box-sizing:border-box}'
      + '.bc-end table{border-collapse:collapse;width:100%}.bc-end td,.bc-end th{border:1px solid #e2e8f0;padding:6px 8px;text-align:center}.bc-end td:nth-child(2){text-align:left}'
      + 'body.hmv-game-full .bc-game .page-title p{display:none}body.hmv-game-full .bc-cam video{max-height:52vh}'
      + '@media(max-width:900px){.bc-stage{grid-template-columns:1fr}}';
    doc.head.appendChild(st);
  }
  function setupHtml() {
    var src = source(), r = roster();
    return '<div class="bc-game"><div class="page-title"><div><h2>🧑‍🏫 Bảng con thông minh</h2><p>Học sinh viết đáp án lên bảng con, giáo viên chụp lớp, AI đọc chữ và chấm. ' + esc(className()) + '</p></div><div class="toolbar"><button class="btn soft" onclick="gameBack()">← Thư viện</button></div></div>'
      + '<div class="bc-box"><h3 style="margin-top:0">Cách chơi</h3><ol style="margin:0;padding-left:20px;line-height:1.6">'
      + '<li>Mỗi em ghi <b>số thẻ</b> của mình (số trong danh sách bên dưới, giống số thẻ Chế độ giấy) ở <b>góc trên bảng con</b>, khoanh tròn.</li>'
      + '<li>Chiếu câu hỏi. Các em viết đáp án <b>to, rõ</b> ở giữa bảng rồi giơ lên, hướng về phía giáo viên.</li>'
      + '<li>Bấm <b>📷 Chụp</b> (webcam) hoặc <b>🖼 Chọn ảnh</b> (điện thoại). Lớp đông thì chụp 2–3 tấm, mỗi tấm một nhóm bàn.</li>'
      + '<li>AI đọc từng bảng và chấm. Bấm vào tên một em để sửa nếu AI đọc nhầm, rồi bấm <b>Câu tiếp theo</b>.</li></ol>'
      + '<p class="bc-tip">Cần khóa Gemini (mục Trợ lý AI › Cài đặt). Ảnh chỉ gửi cho AI để đọc, app không lưu ảnh.</p></div>'
      + '<div class="bc-box bc-form"><h3 style="margin-top:0">Kiểu trả lời</h3><select id="bcMode"><option value="text"' + (abcd() ? '' : ' selected') + '>✍ Viết đáp án (số, từ, phép tính) – lớp 2 trở lên</option><option value="abcd"' + (abcd() ? ' selected' : '') + '>🔠 Chọn A, B, C, D – viết một chữ in hoa (hợp cả lớp 1)</option></select>'
      + '<p class="bc-tip">' + (abcd() ? 'Màn hình hiện 4 phương án như Chế độ giấy. Các em chỉ viết một chữ in hoa A, B, C hoặc D thật to; app tự chấm theo chữ cái.' : 'Các em viết nội dung câu trả lời; AI chấp nhận cách viết tương đương (7 và bảy…).') + '</p></div>'
      + '<div class="bc-box bc-form"><h3 style="margin-top:0">Câu hỏi</h3><p style="margin:0">Đang dùng: <b>' + esc(src.name) + '</b> · ' + src.list.length + ' câu' + (abcd() ? ' trắc nghiệm.' : '. Với câu trắc nghiệm, học sinh viết nội dung đáp án đúng.') + '</p>'
      + '<label for="bcOwn">Hoặc tự nhập câu hỏi, mỗi dòng một câu (để trống thì dùng bộ câu hỏi ở trên):<br><small style="font-weight:400">Viết đáp án: <code>Câu hỏi | Đáp án</code> · Chọn A–D: <code>Câu hỏi | phương án A | B | C | D | chữ đúng</code>, ví dụ <code>3 + 4 = ? | 6 | 7 | 8 | 9 | B</code></small></label><textarea id="bcOwn" placeholder="25 × 4 = ? | 100\nViết từ trái nghĩa với &quot;chăm chỉ&quot; | lười biếng">' + esc(cfg.own) + '</textarea>'
      + '<label for="bcCount">Số câu</label><select id="bcCount">' + ['5', '10', '15', 'all'].map(function (v) { return '<option value="' + v + '"' + (cfg.count === v ? ' selected' : '') + '>' + (v === 'all' ? 'Tất cả' : v + ' câu') + '</option>'; }).join('') + '</select></div>'
      + '<div class="bc-box"><h3 style="margin-top:0">Số thẻ của học sinh (' + r.length + ' em)</h3>' + (r.length ? '<div class="bc-grid">' + r.map(function (s) { return '<div class="bc-st"><i>' + s.no + '</i><span class="nm">' + esc(s.name) + '</span></div>'; }).join('') + '</div>' : '<p>Lớp chưa có danh sách học sinh. Vào mục Lớp học để nhập trước.</p>')
      + '<div class="bc-row"><button class="btn color" data-bc="start"' + (r.length ? '' : ' disabled') + '>▶ Bắt đầu</button></div></div></div>';
  }
  function playHtml() {
    return '<div class="bc-game"><div class="page-title"><div><h2>🧑‍🏫 Bảng con thông minh</h2><p>' + esc(className()) + ' · ' + esc(S.sourceName) + '</p></div><div class="toolbar"><button class="btn soft" data-bc="finish">Kết thúc</button></div></div>'
      + '<div class="bc-stage"><section><div class="bc-box"><div class="bc-head"><span id="bcNo"></span><span id="bcBusy"></span></div><div class="bc-q" id="bcQ"></div><div id="bcAnsWrap"></div>'
      + '<div class="bc-row"><button class="btn color" data-bc="cam" id="bcCamBtn">📷 Mở camera</button><button class="btn color" data-bc="snap" id="bcSnap" style="display:none">📸 Chụp</button>'
      + '<label class="btn soft" style="cursor:pointer">🖼 Chọn ảnh<input type="file" id="bcFile" accept="image/*" capture="environment" multiple hidden></label>'
      + '<button class="btn soft" data-bc="show" id="bcShowBtn">👁 Hiện đáp án</button><button class="btn color" data-bc="next" id="bcNext">Câu tiếp theo ▶</button></div>'
      + '<div class="bc-cam" id="bcCam" style="display:none"><video id="bcVideo" autoplay playsinline muted></video><div id="bcFlash"></div></div><div class="bc-shots" id="bcShots"></div></div></section>'
      + '<aside><div class="bc-box bc-phone"><div class="qr" data-bc-qr title="Bấm để phóng to" data-bc="qr"></div><div><b>📱 Chụp bằng điện thoại</b><p data-bc-link></p><p class="bc-tip">Quét mã, chụp lớp trên điện thoại, ảnh tự gửi về đây. Mã phòng <b data-bc-code></b></p><button class="btn soft" data-bc="qr">⛶ Mã QR lớn</button></div></div>'
      + '<div class="bc-box"><div class="bc-sum" id="bcSum"></div><div class="bc-grid" id="bcGrid"></div><p class="bc-tip">Bấm vào tên để đổi: đúng → sai → chưa có. Viền cam: AI chưa chắc, nên xem lại.</p></div></aside></div></div>';
  }
  function paint() {
    var g = games(); if (!g || !S) return;
    if (S.phase === 'end') { g.innerHTML = endHtml(); return; }
    if (!doc.getElementById('bcQ')) { g.innerHTML = playHtml(); setTimeout(paintLink, 0); }
    var q = S.questions[S.q], res = S.res[S.q] || {}, shots = S.photos[S.q] || [];
    doc.getElementById('bcNo').textContent = 'Câu ' + (S.q + 1) + '/' + S.questions.length;
    doc.getElementById('bcBusy').textContent = busy ? '⏳ AI đang đọc ' + busy + ' ảnh…' : '';
    var qe = doc.getElementById('bcQ'); if (qe.dataset.k !== String(S.q)) { qe.dataset.k = String(S.q); qe.textContent = q.text; }
    var cnt = { A: 0, B: 0, C: 0, D: 0 }; Object.keys(res).forEach(function (k) { if (cnt[res[k].read] != null) cnt[res[k].read]++; });
    doc.getElementById('bcAnsWrap').innerHTML = (S.mode === 'abcd' && q.options ? '<div class="bc-opts">' + q.options.map(function (o, i) { return '<div class="bc-opt' + (S.show && i === q.correct ? ' right' : '') + '"><b>' + LET[i] + '</b><span>' + esc(o) + '</span><em>' + (cnt[LET[i]] || '') + '</em></div>'; }).join('') + '</div>' : '')
      + (S.show ? 'Đáp án: <span class="bc-ans">' + (S.mode === 'abcd' ? LET[q.correct] + '. ' : '') + esc(q.answer) + '</span>' : '');
    doc.getElementById('bcShowBtn').textContent = S.show ? '🙈 Ẩn đáp án' : '👁 Hiện đáp án';
    doc.getElementById('bcNext').textContent = S.q + 1 >= S.questions.length ? 'Xem kết quả ▶' : 'Câu tiếp theo ▶';
    var cam = doc.getElementById('bcCam'), v = doc.getElementById('bcVideo');
    cam.style.display = stream ? '' : 'none'; doc.getElementById('bcSnap').style.display = stream ? '' : 'none';
    doc.getElementById('bcCamBtn').textContent = stream ? '✖ Tắt camera' : '📷 Mở camera';
    if (stream && v.srcObject !== stream) v.srcObject = stream;
    doc.getElementById('bcShots').innerHTML = shots.map(function (p, i) { return '<div class="bc-shot ' + p.state + '"><img src="' + p.url + '" alt="Ảnh ' + (i + 1) + '"><span>' + (p.state === 'wait' ? '⏳ Đang đọc…' : p.state === 'err' ? '⚠ ' + esc(p.err) : (p.from === 'phone' ? '📱 ' : '') + '✓ Đọc được ' + p.n + ' bảng') + '</span></div>'; }).join('');
    var ok = 0, bad = 0;
    doc.getElementById('bcGrid').innerHTML = S.roster.map(function (s) {
      var x = res[s.no]; if (x) { if (x.ok) ok++; else bad++; }
      var cls = x ? (x.ok ? ' ok' : ' bad') + (x.sure === false && x.by !== 'gv' ? ' unsure' : '') : '';
      return '<button type="button" class="bc-st' + cls + '" data-bc-st="' + s.no + '"><i>' + s.no + '</i><span><span class="nm">' + esc(s.name) + '</span>' + (x ? '<span class="rd">' + (x.read ? '“' + esc(x.read) + '”' : '') + (x.ok ? ' ✓' : ' ✗') + '</span>' : '') + '</span></button>';
    }).join('');
    doc.getElementById('bcSum').innerHTML = '<span style="color:#15803d">✓ <b>' + ok + '</b> đúng</span><span style="color:#b91c1c">✗ <b>' + bad + '</b> sai</span><span style="color:#64748b">⏳ <b>' + (S.roster.length - ok - bad) + '</b> chưa có</span>';
  }
  function endHtml() {
    var n = S.questions.length;
    var rows = S.roster.map(function (s) {
      var right = 0, marks = S.questions.map(function (q, i) { var x = (S.res[i] || {})[s.no]; if (!x) return '<td style="color:#94a3b8">–</td>'; if (x.ok) right++; return '<td style="color:' + (x.ok ? '#15803d' : '#b91c1c') + '" title="' + esc(x.read) + '">' + (x.ok ? '✓' : '✗') + '</td>'; }).join('');
      return { s: s, right: right, html: marks };
    });
    S.rows = rows;
    return '<div class="bc-game bc-end"><div class="page-title"><div><h2>🧑‍🏫 Bảng con thông minh · Kết quả</h2><p>' + esc(className()) + ' · ' + esc(S.sourceName) + '</p></div><div class="toolbar"><button class="btn color" data-bc="csv">⇩ Tải bảng kết quả (Excel)</button><button class="btn soft" data-bc="again">↻ Chơi lại</button><button class="btn soft" onclick="gameBack()">← Thư viện</button></div></div>'
      + '<div class="bc-box" style="overflow:auto"><table><thead><tr><th>Thẻ</th><th>Học sinh</th><th>Đúng</th>' + S.questions.map(function (q, i) { return '<th title="' + esc(q.text) + '">C' + (i + 1) + '</th>'; }).join('') + '</tr></thead><tbody>'
      + rows.map(function (r) { return '<tr><td>' + r.s.no + '</td><td>' + esc(r.s.name) + '</td><td><b>' + r.right + '/' + n + '</b></td>' + r.html + '</tr>'; }).join('') + '</tbody></table></div></div>';
  }
  function exportCsv() {
    var q = function (v) { v = String(v == null ? '' : v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var head = ['Thẻ', 'Học sinh', 'Số câu đúng'].concat(S.questions.map(function (x, i) { return 'Câu ' + (i + 1); }));
    var lines = [head.map(q).join(',')].concat(S.roster.map(function (s) {
      var right = 0, m = S.questions.map(function (x, i) { var r = (S.res[i] || {})[s.no]; if (!r) return '–'; if (r.ok) right++; return (r.read || '') + (r.ok ? ' ✓' : ' ✗'); });
      return [s.no, s.name, right].concat(m).map(q).join(',');
    }));
    lines.push(''); S.questions.forEach(function (x, i) { lines.push(q('Câu ' + (i + 1) + ': ' + x.text + ' — Đáp án: ' + x.answer)); });
    var a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'Bang-con_' + className().replace(/[^\wÀ-ỹ.-]+/g, '-') + '.csv'; doc.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- Điều khiển ---------- */
  function collect() {
    var o = doc.getElementById('bcOwn'), c = doc.getElementById('bcCount'), md = doc.getElementById('bcMode');
    if (o) cfg.own = o.value; if (c) cfg.count = c.value; if (md) cfg.mode = md.value === 'abcd' ? 'abcd' : 'text'; write(SKEY, cfg);
  }
  function begin() {
    collect();
    var src = source(), r = roster();
    if (!src.list.length) { toast('Chưa có câu hỏi. Hãy nhập câu hỏi theo dạng “Câu hỏi | Đáp án”.'); return; }
    if (!r.length) { toast('Lớp chưa có danh sách học sinh.'); return; }
    var n = cfg.count === 'all' ? src.list.length : Math.min(src.list.length, Number(cfg.count) || 10);
    S = { mode: cfg.mode, questions: src.list.slice(0, n), sourceName: src.name, roster: r, q: 0, phase: 'answer', res: {}, photos: {}, show: false };
    win.classroomGame = { type: TYPE, started: true };
    var g = games(); if (g) g.innerHTML = playHtml(); paint();
    ensureLink().then(function () { pushState(); paintLink(); }).catch(function () { doc.querySelectorAll('[data-bc-link]').forEach(function (el) { el.textContent = 'Chưa tải được bộ kết nối (kiểm tra mạng).'; }); });
  }
  function next() {
    if (!S) return;
    if (busy && !win.confirm('AI vẫn đang đọc ảnh. Chuyển câu thì kết quả đang đọc sẽ bị bỏ. Vẫn chuyển?')) return;
    if (S.q + 1 >= S.questions.length) { finish(); return; }
    S.q++; S.show = false; paint(); pushState();
  }
  function finish() { if (!S) return; stopCam(); S.phase = 'end'; paint(); pushState(); setTimeout(closeLink, 4000); }
  function toggle(no) {
    var res = S.res[S.q] = S.res[S.q] || {}, x = res[no];
    if (!x) res[no] = { read: '', ok: true, sure: true, by: 'gv' };
    else if (x.ok) { x.ok = false; x.by = 'gv'; }
    else delete res[no];
    paint();
  }
  function render() {
    var g = games(); if (!g) return; css();
    if (!S) { g.innerHTML = setupHtml(); return; }
    if (S.phase === 'end') { g.innerHTML = endHtml(); return; }
    if (!doc.getElementById('bcQ')) g.innerHTML = playHtml();
    paint();
  }

  doc.addEventListener('click', function (e) {
    if (game().type !== TYPE) return;
    var st = e.target.closest('[data-bc-st]'); if (st && S && S.phase === 'answer') { toggle(Number(st.dataset.bcSt)); return; }
    var b = e.target.closest('[data-bc]'); if (!b) return;
    var act = b.dataset.bc;
    if (act === 'start') begin();
    else if (act === 'cam') { if (stream) { stopCam(); paint(); } else openCam(); }
    else if (act === 'snap') snap();
    else if (act === 'show') { S.show = !S.show; paint(); }
    else if (act === 'next') next();
    else if (act === 'finish') { if (win.confirm('Kết thúc và xem kết quả?')) finish(); }
    else if (act === 'csv') exportCsv();
    else if (act === 'qr') bigQr();
    else if (act === 'again') { closeLink(); S = null; win.classroomGame = { type: TYPE, started: false }; render(); }
  });
  doc.addEventListener('change', function (e) {
    if (game().type !== TYPE) return;
    if (e.target.id === 'bcFile') {
      var files = Array.prototype.slice.call(e.target.files || []).slice(0, 4); e.target.value = '';
      files.forEach(function (f) { fileToData(f).then(addPhoto).catch(function () { toast('Không đọc được ảnh ' + f.name); }); });
    } else if (e.target.id === 'bcMode') { collect(); render(); }
    else if (/^bc/.test(e.target.id)) collect();
  });
  doc.addEventListener('keydown', function (e) {
    if (game().type !== TYPE || !S || S.phase !== 'answer' || !stream) return;
    var tag = e.target && e.target.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === ' ' && !e.repeat) { e.preventDefault(); snap(); }
  });

  /* ---------- Gắn vào thư viện trò chơi ---------- */
  try {
    if (Array.isArray(win.classroomGames) && !win.classroomGames.some(function (g) { return g.type === TYPE; }))
      win.classroomGames.splice(Math.max(0, win.classroomGames.findIndex(function (g) { return g.type === 'paper-mode'; }) + 1), 0, { type: TYPE, icon: '🧑‍🏫', title: 'Bảng con thông minh', desc: 'Học sinh viết đáp án lên bảng con, giáo viên chụp lớp, AI đọc chữ viết tay và chấm cả lớp.', tags: ['Cá nhân', 'Luyện tập', 'Củng cố'] });
  } catch (e) {}
  var baseSetup = win.gameSetup, baseRender = win.renderGames, baseStart = win.gameStart, baseBack = win.gameBack, baseOpen = win.openView;
  win.gameSetup = function (t) { if (t === TYPE) { stopCam(); closeLink(); S = null; win.classroomGame = { type: TYPE, started: false }; render(); return; } if (game().type === TYPE) { stopCam(); closeLink(); S = null; } return baseSetup.apply(this, arguments); };
  win.renderGames = function () { if (game().type === TYPE) { render(); return; } var out = baseRender.apply(this, arguments); decorate(); return out; };
  win.gameStart = function () { if (game().type === TYPE) { if (!S) begin(); return; } return baseStart.apply(this, arguments); };
  if (typeof baseBack === 'function') win.gameBack = function () { if (game().type === TYPE) { stopCam(); closeLink(); S = null; } return baseBack.apply(this, arguments); };
  if (typeof baseOpen === 'function') win.openView = function (id) { if (id !== 'games' && game().type === TYPE) { stopCam(); closeLink(); S = null; win.classroomGame = { type: null, started: false }; } var out = baseOpen.apply(this, arguments); if (id === 'games') setTimeout(decorate, 0); return out; };
  function decorate() {
    var g = games(); if (!g) return;
    Array.prototype.forEach.call(g.querySelectorAll('.game-library-card'), function (card) {
      var h = card.querySelector('h3'); if (!h || h.textContent.trim() !== 'Bảng con thông minh' || card.dataset.bc) return;
      card.dataset.bc = '1';
      var tags = card.querySelectorAll('.game-tags span'); if (tags[0]) tags[0].textContent = '👥 Cả lớp'; if (tags[1]) tags[1].textContent = '🤖 AI đọc chữ · cần khóa Gemini';
    });
  }
  /* Thư viện đã vẽ trước khi tệp này chạy: vẽ lại một lần để có thẻ Bảng con thông minh. */
  function redraw() { try { if (!game().type && typeof win.renderGames === 'function' && doc.querySelector('#games .game-library')) win.renderGames(); } catch (e) {} decorate(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', redraw); else setTimeout(redraw, 0);

  win.hmvBangCon = { state: function () { return S; }, addPhoto: addPhoto, toggle: toggle };
})();
