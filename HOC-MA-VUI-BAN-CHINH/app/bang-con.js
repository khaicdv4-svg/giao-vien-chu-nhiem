/* 2.66 · Trò chơi "Bảng con thông minh"
 * Học sinh viết đáp án lên bảng con (góc trên ghi SỐ THẺ, giống số thẻ Chế độ giấy), giơ lên.
 * Giáo viên chụp lớp bằng webcam hoặc điện thoại; AI (Gemini) đọc từng bảng, đối chiếu đáp án và chấm.
 * Giáo viên bấm vào tên để sửa kết quả trước khi chốt. Ảnh chỉ gửi cho AI để đọc, không lưu lại.
 */
(function () {
  'use strict';
  var doc = document, win = window, TYPE = 'bang-con', SKEY = 'hmv_bang_con_cfg';
  var cfg = read(SKEY, { own: '', count: '10', mode: 'text', sound: true });
  if (!cfg.ai || typeof cfg.ai !== 'object') cfg.ai = { grade: '', subject: 'Toán', topic: '', count: '5' };
  var tab = 'type', aiBusy = false, aiNote = null, saved = null, sgk = null;
  if (cfg.sound === undefined) cfg.sound = true;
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
    return { text: text, answer: ans, image: q.image || q.img || '', options: opts, correct: opts ? Number(q.correct) : -1, subject: String(q.subject || '') };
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

  /* ---------- 2.74 · Tạo câu hỏi nhanh ngay trong trò chơi ----------
   * Gõ tay từng câu hoặc nhờ Trợ lý AI soạn (dùng lại "Tạo câu hỏi nhanh" của tro-ly-ai.js).
   * Câu tạo ra ghi vào ô "Tự nhập" (cfg.own) nên bấm Bắt đầu là chơi ngay; nút Lưu vào Kho thì ghi thành một bộ trong Kho câu hỏi. */
  function clean(t) { return String(t == null ? '' : t).replace(/\|/g, '/').replace(/\s+/g, ' ').trim(); }
  function lineOf(q) {
    if (q.options && q.options.length >= 2 && q.correct >= 0) return [clean(q.text)].concat(q.options.map(clean)).concat([LET[q.correct]]).join(' | ');
    return clean(q.text) + ' | ' + clean(q.answer);
  }
  function setOwn(list) { cfg.own = list.map(lineOf).join('\n'); write(SKEY, cfg); }
  function addOwn(items) { var l = ownList(); setOwn(l.concat(items)); }
  function fromDraft(d) {
    if (d.kind === 'SHORT') return { text: d.text, answer: d.answerText, options: null, correct: -1, ai: true, level: d.level };
    if (!abcd() && d.kind === 'TRUEFALSE') return { text: d.text + ' (viết Đúng hoặc Sai)', answer: d.answers[d.correct], options: null, correct: -1, ai: true, level: d.level };
    return { text: d.text, answer: d.answers[d.correct], options: d.answers.slice(), correct: d.correct, ai: true, level: d.level };
  }
  function toDraft(q) {
    var o = q.options && q.correct >= 0 ? q.options : null;
    if (o && o.length === 2 && /^đúng$/i.test(o[0]) && /^sai$/i.test(o[1])) return { kind: 'TRUEFALSE', text: q.text, answers: ['Đúng', 'Sai'], correct: q.correct, answerText: '', ai: q.ai, level: q.level };
    if (o) return { kind: 'ABCD', text: q.text, answers: o.slice(), correct: q.correct, answerText: '', ai: q.ai, level: q.level };
    return { kind: 'SHORT', text: q.text, answers: [], correct: -1, answerText: q.answer, ai: q.ai, level: q.level };
  }
  function ai() { return win.hmvTroLyAI || null; }
  function gradeNow() { var g = doc.getElementById('workspaceGrade'); return g && /^[1-5]$/.test(g.value) ? g.value : '4'; }
  function readNew(p) {
    p = p || 'bkNew';
    var v = function (id) { var e = doc.getElementById(id); return e ? String(e.value || '').trim() : ''; };
    var t = v(p + 'Q'); if (!t) return { err: 'Hãy gõ câu hỏi.', focus: p + 'Q' };
    if (abcd()) {
      var opts = [0, 1, 2, 3].map(function (i) { return v(p + 'A' + i); }), filled = opts.filter(Boolean), c = Number(v(p + 'C'));
      if (filled.length < 2) return { err: 'Cần ít nhất 2 phương án (A, B).', focus: p + (opts[0] ? 'A1' : 'A0') };
      if (opts.slice(0, filled.length).some(function (x) { return !x; })) return { err: 'Hãy điền phương án theo thứ tự A, B, C, D.', focus: p + 'A0' };
      if (!(c >= 0 && c < filled.length)) return { err: 'Chữ cái đúng phải là một phương án đã điền.', focus: p + 'C' };
      return { q: { text: t, answer: filled[c], options: filled, correct: c } };
    }
    var a = v(p + 'A'); if (!a) return { err: 'Hãy gõ đáp án.', focus: p + 'A' };
    return { q: { text: t, answer: a, options: null, correct: -1 } };
  }
  function addTyped() {
    collect();
    var r = readNew(); if (r.err) { toast(r.err); var f = doc.getElementById(r.focus); if (f) f.focus(); return; }
    addOwn([r.q]); saved = null; render(); var q = doc.getElementById('bkNewQ'); if (q) q.focus();
  }
  function runAi() {
    collect();
    var A = ai(); if (!A || typeof A.quickQuestions !== 'function') { aiNote = { bad: true, text: 'App chưa tải xong Trợ lý AI. Hãy tải lại trang.' }; render(); return; }
    if (!cfg.ai.topic) { aiNote = { bad: true, text: 'Hãy gõ bài hoặc chủ đề, ví dụ "Phép nhân với số có hai chữ số".' }; render(); var tp = doc.getElementById('bkAiTopic'); if (tp) tp.focus(); return; }
    aiBusy = true; aiNote = { text: 'AI đang soạn ' + cfg.ai.count + ' câu… (thường mất 10–40 giây)' }; render();
    if (sgk && sgk.topic !== cfg.ai.topic) sgk = null;
    A.quickQuestions({ grade: cfg.ai.grade || gradeNow(), subject: cfg.ai.subject, topic: cfg.ai.topic, count: cfg.ai.count, kind: abcd() ? 'ABCD' : 'SHORT', level: 'ALL', sgk: sgk,
      focus: abcd() ? 'Câu hỏi dùng cho trò chơi bảng con: học sinh chỉ viết một chữ cái A, B, C hoặc D, nên câu hỏi phải ngắn, đọc trên màn hình chiếu là hiểu.' : 'Câu hỏi dùng cho trò chơi bảng con: học sinh viết câu trả lời lên bảng con rồi giơ lên. Đáp án (answerText) phải thật ngắn và chỉ có một cách đúng: một số, một phép tính, hoặc 1–3 từ; không hỏi câu cần giải thích dài.' })
      .then(function (res) {
        var items = res.list.map(fromDraft).filter(function (q) { return q.text && q.answer; });
        addOwn(items); saved = null;
        aiNote = { text: 'AI đã soạn ' + items.length + ' câu, đã thêm vào danh sách bên dưới. Thầy cô xem lại, câu nào chưa ổn thì bấm ✕ để bỏ.' };
      })
      .catch(function (e) {
        var key = /KEY|configured|OLD_SERVER|NO_AI/i.test(String(e && (e.code || '') + ' ' + (e.message || '')));
        aiNote = { bad: true, key: key, text: (e && e.message) || 'AI gặp lỗi. Hãy thử lại.' };
      })
      .then(function () { aiBusy = false; if (game().type === TYPE && !S) render(); });
  }
  function saveOwn() {
    collect();
    var A = ai(), list = ownList(); if (!list.length) { toast('Chưa có câu hỏi để lưu.'); return; }
    if (!A || typeof A.saveQuestions !== 'function') { toast('App chưa tải xong phần Kho. Hãy tải lại trang.'); return; }
    var nameEl = doc.getElementById('bkSetName'), name = nameEl ? nameEl.value.trim() : '';
    A.saveQuestions(list.map(toDraft), { grade: cfg.ai.grade || gradeNow(), subject: cfg.ai.subject || 'Toán', topic: cfg.ai.topic || 'Bảng con thông minh' }, name || ('Bảng con · ' + (cfg.ai.topic || new Date().toLocaleDateString('vi-VN'))))
      .then(function (set) { saved = { name: set.name, n: set.questions.length }; toast('Đã lưu bộ "' + set.name + '" (' + set.questions.length + ' câu) vào Kho câu hỏi.'); render(); })
      .catch(function (e) { toast((e && e.message) || 'Chưa lưu được.'); });
  }
  /* Đang chơi: thêm một câu nghĩ ra tại lớp, chèn ngay sau câu đang chiếu. */
  function addBox() {
    var box = doc.getElementById('bkAddBox'); if (!box) return;
    box.innerHTML = S && S.adding ? '<div class="bk-add"><b>＋ Câu mới</b>' + newRowHtml('bkMid') + '<div class="bk-row"><button class="btn color" type="button" data-bk="midnow">▶ Thêm và chiếu ngay</button><button class="btn soft" type="button" data-bk="midadd">Thêm làm câu tiếp theo</button><button class="btn soft" type="button" data-bk="midclose">Đóng</button></div></div>' : '';
    var q = doc.getElementById('bkMidQ'); if (q) q.focus();
  }
  function addMid(now) {
    var r = readNew('bkMid'); if (r.err) { toast(r.err); var f = doc.getElementById(r.focus); if (f) f.focus(); return; }
    r.q.added = true; S.questions.splice(S.q + 1, 0, r.q); S.adding = false; addBox();
    if (now) next(); else { toast('Đã thêm làm câu ' + (S.q + 2) + '.'); paint(); }
  }
  function saveAdded() {
    var A = ai(), list = S ? S.questions.filter(function (q) { return q.added; }) : []; if (!list.length) return;
    if (!A || typeof A.saveQuestions !== 'function') { toast('App chưa tải xong phần Kho. Hãy tải lại trang.'); return; }
    A.saveQuestions(list.map(toDraft), { grade: cfg.ai.grade || gradeNow(), subject: cfg.ai.subject || 'Toán', topic: cfg.ai.topic || 'Bảng con thông minh' }, 'Bảng con · câu thêm ngày ' + new Date().toLocaleDateString('vi-VN'))
      .then(function (set) { S.savedAdded = set.name; toast('Đã lưu ' + set.questions.length + ' câu vào Kho: "' + set.name + '".'); var b = doc.querySelector('[data-bk="saveadded"]'); if (b) { b.disabled = true; b.textContent = '✓ Đã lưu vào Kho'; } })
      .catch(function (e) { toast((e && e.message) || 'Chưa lưu được.'); });
  }
  /* 2.77: chọn tiết từ PPCT Hub (dùng chung hộp chọn của Trợ lý AI); có đăng nhập kho thì gửi kèm trang SGK cho AI. */
  function openPpct() {
    collect(); var H = win.hmvPpctHub; if (!H || typeof H.open !== 'function') { toast('Chưa tải được phần PPCT Hub. Hãy tải lại trang.'); return; }
    H.open({ grade: cfg.ai.grade || gradeNow(), subject: cfg.ai.subject, onUse: function (list, info) {
      var f = info && info.form || {};
      if (f.grade) cfg.ai.grade = String(f.grade); if (f.subject) cfg.ai.subject = f.subject; if (f.topic) cfg.ai.topic = String(f.topic).slice(0, 200); write(SKEY, cfg);
      sgk = { images: (list || []).slice(0, 8), note: info && info.note || f.topic || '', focus: info && info.focus || '', topic: cfg.ai.topic };
      aiNote = { text: 'Đã chọn tiết từ PPCT Hub' + (sgk.images.length ? ', AI sẽ đọc kèm ' + sgk.images.length + ' trang SGK' : '') + '. Bấm ✨ Soạn câu hỏi.' };
      if (game().type === TYPE && !S) render();
    } });
  }
  function removeOwn(i) { var l = ownList(); l.splice(i, 1); setOwn(l); saved = null; render(); }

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
  /* 2.76: câu tiếng Anh thì chấm đúng chính tả. Nhận ra nhờ môn của câu, hoặc câu và đáp án đều không có chữ có dấu tiếng Việt. */
  var VN_CHAR = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  function isEnglishQ(q) {
    if (!q) return false;
    if (/^ti[eế]ng anh$/i.test(String(q.subject || '').trim())) return true;
    var a = String(q.answer || ''), t = String(q.text || '');
    return !VN_CHAR.test(a) && !VN_CHAR.test(t) && /[A-Za-z]{2,}/.test(a) && !/^(true|false)$/i.test(a.trim());
  }
  var EN_RULE = 'Đây là câu môn Tiếng Anh: "ok" chỉ là true khi học sinh viết đúng chính tả tiếng Anh từng chữ cái (sai, thiếu hoặc thừa một chữ cái là sai; với câu nhiều từ phải đủ từ và đúng thứ tự); không phân biệt chữ hoa, chữ thường; bỏ qua dấu chấm, dấu phẩy ở cuối. Đọc kĩ nét chữ trẻ em dễ nhầm như a/o, n/h, u/v, i/l, e/c; chữ khó đọc thì để "sure" là false thay vì đoán.\n';
  function askAi(dataUrl, q) {
    var f = win.hmvAiFetch || win.fetch;
    var list = S.roster.map(function (s) { return s.no + '. ' + s.name; }).join('\n');
    var body = {
      tier: 'quality', thinking: 'low', json: true, temperature: 0.1, maxOutputTokens: 4096, timeoutMs: 60000,
      system: 'Bạn là trợ lý chấm bài cho giáo viên tiểu học Việt Nam. Bạn đọc chữ viết tay trên bảng con của học sinh trong ảnh chụp lớp học. Chỉ ghi những gì thật sự đọc được, không đoán bừa.',
      schema: { type: 'ARRAY', items: { type: 'OBJECT', properties: { no: { type: 'INTEGER' }, read: { type: 'STRING' }, ok: { type: 'BOOLEAN' }, sure: { type: 'BOOLEAN' } }, required: ['no', 'read', 'ok', 'sure'] } },
      contents: [{ role: 'user', parts: [
        { text: 'Ảnh chụp học sinh giơ bảng con. Mỗi bảng có SỐ THẺ của học sinh ở góc trên (có thể khoanh tròn) và câu trả lời viết to ở giữa.\n'
          + (!abcd() && isEnglishQ(q) ? EN_RULE : '')
          + (abcd() ? 'Học sinh chỉ viết MỘT chữ cái in hoa A, B, C hoặc D. "read" chỉ ghi đúng một chữ cái đó (nếu không phải A–D thì ghi nguyên văn). Chú ý phân biệt B với 8, D với O/0, C với G.\nĐáp án đúng: ' + LET[q.correct] + '\n' : 'Câu hỏi: ' + q.text + '\nĐáp án đúng: ' + q.answer + '\n')
          + '\nDanh sách học sinh (số thẻ. tên):\n' + list + '\n\n'
          + 'Với mỗi bảng con nhìn thấy, trả về một phần tử: "no" là số thẻ đọc được (nếu không có số mà có tên thì dùng số thẻ của tên đó); "read" là câu trả lời đọc được, ghi đúng như học sinh viết; '
          + '"ok" là true nếu câu trả lời đúng ý đáp án' + (!abcd() && isEnglishQ(q) ? ' theo quy tắc chấm tiếng Anh ở trên' : '') + ' (chấp nhận cách viết tương đương như 7 và bảy, khác hoa thường, thiếu dấu câu; với phép tính phải đúng kết quả); "sure" là false nếu chữ mờ, bị che hoặc không chắc số thẻ. '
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
      var res = S.res[qi] = S.res[qi] || {}, n = 0, fresh = [];
      arr.forEach(function (x) {
        var no = Number(x && x.no), st = byNo(no); if (!st) return;
        var old = res[no]; if (old && old.by === 'gv') return;
        if (old && old.sure && x.sure === false) return;
        var rd = String(x.read || '').trim().slice(0, 60), ok = !!x.ok;
        if (abcd()) { var L = rd.toUpperCase().replace(/[^A-D]/g, ''); if (L.length === 1) rd = L; ok = rd === LET[q.correct]; }
        if (!res[no]) fresh.push(no);
        res[no] = { read: rd, ok: ok, sure: x.sure !== false, by: 'ai' }; n++;
      });
      ph.state = 'done'; ph.n = n; if (cb) cb(true, n);
      if (S && S.q === qi) { if (S.show) paint(); else revealNew(qi, fresh); }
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
    doc.querySelectorAll('[data-bk-link]').forEach(function (el) {
      el.className = 'bk-linkst' + (on ? ' on' : st === 'error' || st === 'offline' ? ' err' : '');
      el.textContent = on ? '📱 Điện thoại đã kết nối' : st === 'online' ? 'Chờ điện thoại quét mã…' : st === 'error' ? 'Lỗi kết nối máy chủ' : st === 'offline' ? 'Mất mạng – đang thử lại…' : 'Đang mở phòng…';
    });
    doc.querySelectorAll('[data-bk-code]').forEach(function (el) { el.textContent = linkCode; });
    doc.querySelectorAll('[data-bk-qr]').forEach(function (el) {
      if (!linkCode || el.dataset.code === linkCode) return;
      loadQr().then(function () { var q = win.qrcode(0, 'M'); q.addData(phoneUrl()); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); el.dataset.code = linkCode; }).catch(function () { el.textContent = 'Chưa tạo được mã QR (kiểm tra mạng).'; });
    });
  }
  function bigQr() {
    loadQr().then(function () {
      var o = doc.getElementById('bkQrBig'); if (o) { o.remove(); return; }
      var q = win.qrcode(0, 'M'); q.addData(phoneUrl()); q.make();
      o = doc.createElement('div'); o.id = 'bkQrBig';
      o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#0f172acc;display:grid;place-items:center;padding:20px';
      o.innerHTML = '<div style="background:#fff;color:#1e1b4b;border-radius:24px;padding:24px;text-align:center;max-width:520px;width:100%"><h3 style="margin:0 0 10px">📱 Quét mã bằng camera điện thoại</h3><div style="width:min(70vh,420px);margin:0 auto">' + q.createSvgTag({ cellSize: 10, margin: 2, scalable: true }) + '</div><p>Mã phòng <b style="font-size:24px;letter-spacing:.15em">' + linkCode + '</b></p><p data-bk-link></p><button class="btn color" type="button">Đóng</button></div>';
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
    var v = doc.getElementById('bkVideo'); if (!v || !v.videoWidth) { toast('Camera chưa sẵn sàng.'); return; }
    var fl = doc.getElementById('bkFlash'); if (fl) { fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); }
    addPhoto(shrink(v, 2000));
  }

  /* ---------- 2.67 · Âm thanh và hiệu ứng ----------
   * Đọc xong ảnh: tên được nhận "bật" lên lần lượt kèm tiếng ting. Hiện đáp án: tiếng đúng + pháo giấy quanh các em đúng
   * (không phát tiếng sai lớn). Tổng kết: nhạc mừng chiến thắng, pháo giấy, bục Top 3. */
  var actx = null, EMO = ['🎉', '⭐', '🌟', '✨', '💫', '🎈', '👏', '🥳'];
  function tone(kind, step) {
    if (!cfg.sound) return;
    try {
      var C = win.AudioContext || win.webkitAudioContext; if (!C) return;
      if (!actx || actx.state === 'closed') actx = new C(); if (actx.state === 'suspended') actx.resume();
      var now = actx.currentTime, base = kind === 'ting' ? [880 * Math.pow(2, ((step || 0) % 8) / 12)] : kind === 'end' ? [523, 659, 784, 1046] : kind === 'soft' ? [659, 880] : [523, 784];
      base.forEach(function (f, i) { var o = actx.createOscillator(), g = actx.createGain(), t = now + .02 + i * .1; o.type = kind === 'ting' ? 'sine' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(kind === 'ting' ? .07 : .12, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .32); o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + .35); });
    } catch (e) {}
  }
  function mp3(src, vol) { if (!cfg.sound) return; try { var a = new win.Audio(src); a.volume = vol; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  function rightSound() { if (!cfg.sound) return; try { if (win.hmvDungSai && typeof win.hmvDungSai.right === 'function') { win.hmvDungSai.right(1); return; } } catch (e) {} mp3('assets/audio/tra-loi-dung.mp3', .7); }
  function fxCss() {
    if (doc.getElementById('bkFxCss')) return;
    var st = doc.createElement('style'); st.id = 'bkFxCss';
    st.textContent = '#bkFx{position:fixed;inset:0;pointer-events:none;z-index:9990;overflow:hidden}'
      + '.bk-bit{position:fixed;left:0;top:0;width:9px;height:14px;border-radius:2px}.bk-emo{position:fixed;left:0;top:0;font-size:24px;transform:translate(-50%,-50%)}'
      + '.bk-banner{position:fixed;left:50%;top:22%;transform:translate(-50%,-50%);padding:18px 34px;border-radius:26px;background:#fff;color:#14532d;font:900 clamp(26px,4vw,48px)/1.15 system-ui,sans-serif;text-align:center;box-shadow:0 18px 60px #14532d55,0 0 0 6px #fde68a;animation:bcBan 2.6s ease forwards}'
      + '.bk-banner small{display:block;font-size:.45em;font-weight:700;color:#475569;margin-top:6px}'
      + '@keyframes bcBan{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}12%{opacity:1;transform:translate(-50%,-50%) scale(1.08)}20%{transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-60%) scale(.95)}}'
      + '.bk-st.pop{animation:bcPop .55s cubic-bezier(.3,1.6,.5,1)}@keyframes bcPop{0%{transform:scale(.7)}60%{transform:scale(1.12)}100%{transform:scale(1)}}'
      + '.bk-st.hide{opacity:.35;filter:grayscale(1)}'
      + '.bk-st.glow{box-shadow:0 0 0 4px #fde68a,0 0 22px #22c55e88}'
      + '.bk-podium{display:flex;justify-content:center;align-items:flex-end;gap:14px;margin:6px 0 4px}.bk-pod{text-align:center;width:min(30%,200px)}'
      + '.bk-pod .nm{font-weight:900;font-size:clamp(16px,1.6vw,22px);margin-bottom:6px}.bk-pod .bx{border-radius:16px 16px 0 0;color:#fff;font-weight:900;font-size:28px;display:grid;place-items:center;box-shadow:inset 0 -8px 0 #0002}'
      + '.bk-pod.p1 .bx{height:150px;background:linear-gradient(#fbbf24,#d97706)}.bk-pod.p2 .bx{height:110px;background:linear-gradient(#cbd5e1,#64748b)}.bk-pod.p3 .bx{height:80px;background:linear-gradient(#fdba74,#c2410c)}'
      + '.bk-pod .sc{font-size:14px;font-weight:700;color:#475569}.bk-pod{animation:bcRise .8s cubic-bezier(.3,1.4,.5,1) both}.bk-pod.p1{animation-delay:.6s}.bk-pod.p2{animation-delay:.3s}@keyframes bcRise{0%{opacity:0;transform:translateY(60px)}100%{opacity:1;transform:none}}'
      + '.bk-praise{text-align:center;font-weight:900;font-size:clamp(20px,2.2vw,30px);color:#14532d;margin:4px 0 0}';
    doc.head.appendChild(st);
  }
  function layer() { fxCss(); var l = doc.getElementById('bkFx'); if (!l) { l = doc.createElement('div'); l.id = 'bkFx'; doc.body.appendChild(l); } return l; }
  function anim(el, frames, ms, done) { try { var a = el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }); a.onfinish = function () { el.remove(); if (done) done(); }; } catch (e) { el.remove(); } }
  function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function confetti(n) {
    var l = layer(), W = win.innerWidth, cols = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#facc15'];
    for (var i = 0; i < n; i++) { var b = doc.createElement('div'); b.className = 'bk-bit'; b.style.background = cols[i % cols.length]; l.appendChild(b); var x = Math.random() * W, dx = (Math.random() - .5) * 240, r = Math.random() * 720; anim(b, [{ transform: 'translate(' + x + 'px,-20px) rotate(0)' }, { transform: 'translate(' + (x + dx) + 'px,' + (win.innerHeight + 30) + 'px) rotate(' + r + 'deg)' }], 1800 + Math.random() * 1400); }
  }
  function sparks(x, y, n) {
    var l = layer();
    for (var i = 0; i < n; i++) { var e = doc.createElement('div'); e.className = 'bk-emo'; e.textContent = EMO[i % EMO.length]; l.appendChild(e); var a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 70; anim(e, [{ transform: 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: 'translate(' + (x + Math.cos(a) * d) + 'px,' + (y + Math.sin(a) * d) + 'px) translate(-50%,-50%) scale(1)', opacity: 0 }], 900 + Math.random() * 400); }
  }
  function banner(t, sub) { var l = layer(), old = l.querySelector('.bk-banner'); if (old) old.remove(); var b = doc.createElement('div'); b.className = 'bk-banner'; b.innerHTML = esc(t) + (sub ? '<small>' + esc(sub) + '</small>' : ''); l.appendChild(b); setTimeout(function () { b.remove(); }, 2700); }
  /* Tên mới được AI nhận: tạm ẩn rồi "bật" lên lần lượt. */
  function revealNew(qi, nos) {
    if (!nos.length) return;
    S.hold = S.hold || {}; nos.forEach(function (no) { S.hold[no] = 1; }); paint();
    nos.forEach(function (no, i) {
      setTimeout(function () {
        if (!S || S.q !== qi) return; delete S.hold[no]; paint();
        var el = doc.querySelector('[data-bk-st="' + no + '"]'); if (el) { el.classList.add('pop'); var c = center(el); sparks(c.x, c.y, 4); }
        tone('ting', i);
        if (S.hold && !Object.keys(S.hold).length) milestone();
      }, 250 + i * Math.max(90, Math.min(220, 2400 / nos.length)));
    });
  }
  function milestone() {
    var res = S.res[S.q] || {}, n = Object.keys(res).length, all = S.roster.length;
    S.mile = S.mile || {};
    if (n >= all && !S.mile[S.q + 'f']) { S.mile[S.q + 'f'] = 1; banner('Đã đọc đủ cả lớp! 🎉', 'Thầy cô có thể hiện đáp án'); confetti(50); mp3('assets/audio/cheer.mp3', .5); }
  }
  function fxShow() {
    var res = S.res[S.q] || {}, nos = Object.keys(res), ok = nos.filter(function (k) { return res[k].ok; }), r = nos.length ? ok.length / nos.length : 0;
    ok.forEach(function (no, i) { setTimeout(function () { var el = doc.querySelector('[data-bk-st="' + no + '"]'); if (el) { el.classList.add('glow', 'pop'); if (i < 12) { var c = center(el); sparks(c.x, c.y, 5); } } }, i * 60); });
    if (!nos.length) return;
    rightSound();
    if (r === 1) { banner('Tuyệt vời! Cả lớp đều đúng! 🏆'); confetti(110); setTimeout(function () { mp3('assets/audio/cheer.mp3', .6); }, 350); }
    else if (r >= .7) { banner('Xuất sắc! ' + ok.length + ' bạn trả lời đúng 🌟'); confetti(70); setTimeout(function () { mp3('assets/audio/cheer.mp3', .5); }, 350); }
    else if (r >= .4) { banner('Giỏi lắm! ' + ok.length + ' bạn đúng 👏'); confetti(35); }
    else banner('Cùng xem lại nhé! 💡', ok.length + ' bạn trả lời đúng');
  }
  function fxEnd() {
    var rows = S.rows || [], took = rows.filter(function (r) { return r.done; });
    confetti(140); setTimeout(function () { confetti(90); }, 900);
    var pct = S.pct || 0;
    banner(pct >= 80 ? 'Hoàn thành xuất sắc! 🎊' : 'Hoàn thành! 🎊', took.length ? className() + ' đúng ' + pct + '%' : '');
    var played = false; try { played = cfg.sound && win.hmvMung && typeof win.hmvMung.play === 'function' ? win.hmvMung.play(1, function () { tone('end'); }) : false; } catch (e) {}
    if (!played) tone('end');
  }
  function stopFx() { var l = doc.getElementById('bkFx'); if (l) l.innerHTML = ''; try { if (win.hmvMung) win.hmvMung.stop(); } catch (e) {} }

  /* ---------- Giao diện ---------- */
  function css() {
    if (doc.getElementById('bkCss')) return;
    var st = doc.createElement('style'); st.id = 'bkCss';
    st.textContent = '.bk-game{color:#1e1b4b}.bk-box{background:#fff;border-radius:20px;padding:16px 18px;box-shadow:0 8px 24px #4c1d951a;margin-bottom:14px}'
      + '.bk-stage{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(300px,1fr);gap:16px;align-items:start}'
      + '.bk-q{font-size:clamp(24px,2.6vw,38px);font-weight:850;line-height:1.25;margin:6px 0 10px}.bk-head{display:flex;justify-content:space-between;gap:10px;color:#6d28d9;font-weight:800}'
      + '.bk-ans{display:inline-block;background:#dcfce7;border:2px solid #22c55e;border-radius:12px;padding:4px 14px;font-weight:800;font-size:clamp(18px,1.8vw,26px);color:#14532d}'
      + '.bk-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:4px 0 12px}.bk-opt{display:flex;align-items:center;gap:12px;border:2px solid #ddd6fe;border-radius:16px;padding:10px 14px;background:#faf5ff;font-size:clamp(20px,2vw,30px);font-weight:700}'
      + '.bk-opt b{background:#6d28d9;color:#fff;border-radius:12px;width:1.8em;height:1.8em;display:grid;place-items:center}.bk-opt em{margin-left:auto;font-style:normal;color:#6d28d9}.bk-opt.right{background:#dcfce7;border-color:#22c55e}.bk-opt.right b{background:#16a34a}'
      + '.bk-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px}'
      + '.bk-cam{position:relative;margin-top:10px;border-radius:14px;overflow:hidden;background:#0f172a}.bk-cam video{width:100%;display:block;max-height:46vh;object-fit:contain}'
      + '#bkFlash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}#bkFlash.on{animation:bcFl .35s}@keyframes bcFl{0%{opacity:.9}100%{opacity:0}}'
      + '.bk-shots{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.bk-shot{position:relative;width:120px;border-radius:10px;overflow:hidden;border:2px solid #c4b5fd;font-size:12px;background:#f5f3ff}'
      + '.bk-shot img{width:100%;height:72px;object-fit:cover;display:block}.bk-shot span{display:block;padding:3px 6px;font-weight:700}.bk-shot.err{border-color:#f87171}.bk-shot.done{border-color:#22c55e}'
      + '.bk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}'
      + '.bk-st{display:flex;gap:6px;align-items:center;border:2px solid #e2e8f0;border-radius:12px;padding:6px 8px;background:#f8fafc;cursor:pointer;text-align:left;font:inherit;color:#334155;min-height:52px}'
      + '.bk-st i{font-style:normal;font-weight:800;background:#e2e8f0;border-radius:7px;padding:0 6px;font-size:13px}.bk-st .nm{font-weight:700;font-size:14px;line-height:1.15}.bk-st .rd{display:block;font-size:13px;font-weight:600;color:#475569}'
      + '.bk-st.ok{background:#dcfce7;border-color:#22c55e}.bk-st.ok i{background:#16a34a;color:#fff}.bk-st.bad{background:#fee2e2;border-color:#f87171}.bk-st.bad i{background:#dc2626;color:#fff}.bk-st.unsure{outline:3px dashed #f59e0b;outline-offset:-3px}'
      + '.bk-phone{display:grid;grid-template-columns:120px 1fr;gap:12px;align-items:center}.bk-phone .qr{width:120px;cursor:pointer}.bk-phone .qr svg{width:100%;height:auto;display:block}.bk-phone p{margin:4px 0}'
      + '.bk-linkst{font-weight:800;color:#b45309}.bk-linkst.on{color:#15803d}.bk-linkst.err{color:#b91c1c}'
      + '.bk-sum{display:flex;gap:14px;flex-wrap:wrap;font-weight:800;margin-bottom:10px}.bk-sum b{font-size:24px}.bk-tip{color:#64748b;font-size:14px;margin:6px 0 0}'
      + '.bk-form label{display:block;font-weight:700;margin:10px 0 4px}.bk-form textarea{width:100%;min-height:120px;border:2px solid #ddd6fe;border-radius:12px;padding:10px;font:inherit;box-sizing:border-box}'
      + '.bk-end table{border-collapse:collapse;width:100%}.bk-end td,.bk-end th{border:1px solid #e2e8f0;padding:6px 8px;text-align:center}.bk-end td:nth-child(2){text-align:left}'
      + 'body.hmv-game-full .bk-game .page-title p{display:none}body.hmv-game-full .bk-cam video{max-height:52vh}'
      + '.bk-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.bk-tabs button{border:2px solid #ddd6fe;background:#faf5ff;border-radius:999px;padding:8px 14px;font:inherit;font-weight:800;color:#5b21b6;cursor:pointer}.bk-tabs button.on{background:#6d28d9;border-color:#6d28d9;color:#fff}'
      + '.bk-new{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) auto;gap:8px;align-items:end}.bk-new.abcd{grid-template-columns:repeat(4,minmax(0,1fr))}.bk-new.abcd .wide{grid-column:1/-1}'
      + '.bk-new input,.bk-new select,.bk-ai input,.bk-ai select{width:100%;box-sizing:border-box;border:2px solid #ddd6fe;border-radius:12px;padding:9px 10px;font:inherit;background:#fff}.bk-new label,.bk-ai label{margin:0 0 4px;font-size:14px}'
      + '.bk-ai{display:grid;grid-template-columns:90px minmax(0,1fr) minmax(0,2fr) 100px;gap:8px;align-items:end}.bk-ai .wide{grid-column:1/-1}'
      + '.bk-note{border-radius:12px;padding:8px 12px;background:#eef2ff;color:#3730a3;font-weight:600;margin-top:8px}.bk-note.bad{background:#fef2f2;color:#b91c1c}'
      + '.bk-own{margin-top:12px;border:2px dashed #c4b5fd;border-radius:14px;padding:10px 12px;background:#fdfcff}.bk-own ol{margin:6px 0;padding-left:24px;max-height:280px;overflow:auto}.bk-own li{padding:4px 0;border-bottom:1px solid #f1f5f9;display:flex;gap:8px;align-items:center;justify-content:space-between}'
      + '.bk-own li .t{flex:1;min-width:0}.bk-own li .a{color:#15803d;font-weight:800}.bk-own li .ai{font-size:12px;background:#ede9fe;color:#6d28d9;border-radius:6px;padding:0 5px;margin-left:4px}.bk-x{border:0;background:#fee2e2;color:#b91c1c;border-radius:8px;width:30px;height:30px;cursor:pointer;font-weight:900;flex:none}'
      + '.bk-ownhead{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center}.bk-save{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}.bk-save input{flex:1;min-width:180px;border:2px solid #ddd6fe;border-radius:12px;padding:8px 10px;font:inherit}'
      + '.bk-form details{margin-top:12px}.bk-form summary{cursor:pointer;font-weight:700;color:#5b21b6}'
      + '.bk-add{margin-top:10px;border:2px dashed #c4b5fd;border-radius:14px;padding:10px 12px;background:#faf5ff}'
      + '@media(max-width:900px){.bk-stage{grid-template-columns:1fr}}@media(max-width:640px){.bk-new,.bk-new.abcd{grid-template-columns:1fr 1fr}.bk-new .wide,.bk-new .q{grid-column:1/-1}.bk-ai{grid-template-columns:1fr 1fr}.bk-ai .tp{grid-column:1/-1}}';
    doc.head.appendChild(st);
  }
  function newRowHtml(prefix) {
    var p = prefix || 'bkNew';
    if (abcd()) return '<div class="bk-new abcd"><label class="wide">Câu hỏi<input id="' + p + 'Q" placeholder="Ví dụ: 3 + 4 = ?" autocomplete="off"></label>'
      + LET.map(function (L, i) { return '<label>' + L + '<input id="' + p + 'A' + i + '" placeholder="Phương án ' + L + (i > 1 ? ' (có thể bỏ trống)' : '') + '" autocomplete="off"></label>'; }).join('')
      + '<label>Chữ đúng<select id="' + p + 'C">' + LET.map(function (L, i) { return '<option value="' + i + '">' + L + '</option>'; }).join('') + '</select></label></div>';
    return '<div class="bk-new"><label class="q">Câu hỏi<input id="' + p + 'Q" placeholder="Ví dụ: 25 × 4 = ?" autocomplete="off"></label><label>Đáp án<input id="' + p + 'A" placeholder="100" autocomplete="off"></label>' + (prefix ? '' : '<button class="btn color" type="button" data-bk="add">＋ Thêm</button>') + '</div>';
  }
  function qBoxHtml(src) {
    var own = ownList(), subs = (ai() && ai().subjects) || ['Toán', 'Tiếng Việt', 'Khoa học', 'Lịch sử và Địa lí', 'Đạo đức', 'Tự nhiên và Xã hội', 'Tin học', 'Công nghệ', 'Tiếng Anh'];
    var g = cfg.ai.grade || gradeNow();
    var typed = newRowHtml() + (abcd() ? '<div class="bk-row"><button class="btn color" type="button" data-bk="add">＋ Thêm câu</button></div>' : '') + '<p class="bk-tip">Gõ xong bấm <b>Enter</b> là thêm câu, con trỏ quay về ô câu hỏi để gõ tiếp.</p>';
    var aiForm = '<div class="bk-ai"><label>Lớp<select id="bkAiGrade">' + ['1', '2', '3', '4', '5'].map(function (x) { return '<option' + (x === g ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>'
      + '<label>Môn<select id="bkAiSubject">' + subs.map(function (x) { return '<option' + (x === cfg.ai.subject ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label>'
      + '<label class="tp">Bài / chủ đề<input id="bkAiTopic" value="' + esc(cfg.ai.topic) + '" placeholder="Ví dụ: Nhân với số có hai chữ số" autocomplete="off"></label>'
      + '<label>Số câu<select id="bkAiCount">' + ['3', '5', '8', '10'].map(function (x) { return '<option' + (x === String(cfg.ai.count) ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label></div>'
      + '<div class="bk-row"><button class="btn soft" type="button" data-bk="ppct">' + (sgk && sgk.topic === cfg.ai.topic ? '🔄 Chọn tiết khác' : '📚 Chọn tiết từ PPCT Hub') + '</button><button class="btn color" type="button" data-bk="ai"' + (aiBusy ? ' disabled' : '') + '>' + (aiBusy ? '⏳ AI đang soạn…' : '✨ Soạn câu hỏi') + '</button><span class="bk-tip" style="margin:0">' + (abcd() ? 'AI soạn câu trắc nghiệm A–D.' : 'AI soạn câu có đáp án ngắn (số, phép tính, 1–3 từ) để viết lên bảng.') + '</span></div>'
      + (aiNote ? '<div class="bk-note' + (aiNote.bad ? ' bad' : '') + '">' + esc(aiNote.text) + (aiNote.key ? ' <button class="btn soft" type="button" data-bk="aikey">🔑 Kết nối Gemini</button>' : '') + '</div>' : '');
    var list = own.length ? '<div class="bk-own"><div class="bk-ownhead"><b>Câu tự tạo: ' + own.length + ' câu</b><span><button class="btn soft" type="button" data-bk="clear">🗑 Xóa hết</button></span></div><ol>'
      + own.map(function (q, i) { return '<li><span class="t">' + esc(q.text) + (q.options ? ' <small>(' + q.options.map(function (o, k) { return LET[k] + '. ' + esc(o); }).join(' · ') + ')</small>' : '') + ' → <span class="a">' + (q.options ? LET[q.correct] + '. ' : '') + esc(q.answer) + '</span></span><button type="button" class="bk-x" data-bk-del="' + i + '" title="Bỏ câu này" aria-label="Bỏ câu ' + (i + 1) + '">✕</button></li>'; }).join('') + '</ol>'
      + '<div class="bk-save"><input id="bkSetName" placeholder="Tên bộ khi lưu, ví dụ: Toán 4 · Nhân với số có hai chữ số" value="' + esc(cfg.ai.topic ? 'Bảng con · ' + cfg.ai.topic : '') + '"><button class="btn soft" type="button" data-bk="save">💾 Lưu vào Kho</button></div>'
      + (saved ? '<div class="bk-note">✓ Đã lưu bộ “' + esc(saved.name) + '” (' + saved.n + ' câu) vào Kho câu hỏi.</div>' : '<p class="bk-tip">Không lưu cũng chơi được. Lưu vào Kho thì lần sau và các trò khác dùng lại được.</p>') + '</div>' : '';
    return '<div class="bk-box bk-form"><h3 style="margin-top:0">Câu hỏi</h3><p style="margin:0">Đang dùng: <b>' + esc(src.name) + '</b> · ' + src.list.length + ' câu' + (own.length ? ' (chơi hết các câu tự tạo).' : abcd() ? ' trắc nghiệm.' : '. Với câu trắc nghiệm, học sinh viết nội dung đáp án đúng.') + '</p>'
      + '<h4 style="margin:12px 0 0">⚡ Tạo câu hỏi nhanh</h4><div class="bk-tabs" role="tablist"><button type="button" data-bk="tab" data-tab="type" class="' + (tab === 'type' ? 'on' : '') + '">✍ Gõ nhanh</button><button type="button" data-bk="tab" data-tab="ai" class="' + (tab === 'ai' ? 'on' : '') + '">🤖 AI soạn giúp</button></div>'
      + (tab === 'ai' ? aiForm : typed) + list
      + '<details' + (own.length ? '' : '') + '><summary>📋 Dán nhiều câu một lúc</summary><label for="bkOwn">Mỗi dòng một câu (để trống thì dùng bộ câu hỏi ở trên):<br><small style="font-weight:400">Viết đáp án: <code>Câu hỏi | Đáp án</code> · Chọn A–D: <code>Câu hỏi | phương án A | B | C | D | chữ đúng</code>, ví dụ <code>3 + 4 = ? | 6 | 7 | 8 | 9 | B</code></small></label><textarea id="bkOwn" placeholder="25 × 4 = ? | 100\nViết từ trái nghĩa với &quot;chăm chỉ&quot; | lười biếng">' + esc(cfg.own) + '</textarea><div class="bk-row"><button class="btn soft" type="button" data-bk="paste">✓ Cập nhật danh sách</button></div></details>';
  }
  function setupHtml() {
    var src = source(), r = roster();
    return '<div class="bk-game"><div class="page-title"><div><h2>🧑‍🏫 Bảng con thông minh</h2><p>Học sinh viết đáp án lên bảng con, giáo viên chụp lớp, AI đọc chữ và chấm. ' + esc(className()) + '</p></div><div class="toolbar"><button class="btn soft" onclick="gameBack()">← Thư viện</button></div></div>'
      + '<div class="bk-box"><h3 style="margin-top:0">Cách chơi</h3><ol style="margin:0;padding-left:20px;line-height:1.6">'
      + '<li>Mỗi em ghi <b>số thẻ</b> của mình (số trong danh sách bên dưới, giống số thẻ Chế độ giấy) ở <b>góc trên bảng con</b>, khoanh tròn.</li>'
      + '<li>Chiếu câu hỏi. Các em viết đáp án <b>to, rõ</b> ở giữa bảng rồi giơ lên, hướng về phía giáo viên.</li>'
      + '<li>Bấm <b>📷 Chụp</b> (webcam) hoặc <b>🖼 Chọn ảnh</b> (điện thoại). Lớp đông thì chụp 2–3 tấm, mỗi tấm một nhóm bàn.</li>'
      + '<li>AI đọc từng bảng và chấm. Bấm vào tên một em để sửa nếu AI đọc nhầm, rồi bấm <b>Câu tiếp theo</b>.</li></ol>'
      + '<p class="bk-tip">Cần khóa Gemini (mục Trợ lý AI › Cài đặt). Ảnh chỉ gửi cho AI để đọc, app không lưu ảnh.</p></div>'
      + '<div class="bk-box bk-form"><h3 style="margin-top:0">Kiểu trả lời</h3><select id="bkMode"><option value="text"' + (abcd() ? '' : ' selected') + '>✍ Viết đáp án (số, từ, phép tính) – lớp 2 trở lên</option><option value="abcd"' + (abcd() ? ' selected' : '') + '>🔠 Chọn A, B, C, D – viết một chữ in hoa (hợp cả lớp 1)</option></select>'
      + '<p class="bk-tip">' + (abcd() ? 'Màn hình hiện 4 phương án như Chế độ giấy. Các em chỉ viết một chữ in hoa A, B, C hoặc D thật to; app tự chấm theo chữ cái.' : 'Các em viết nội dung câu trả lời; AI chấp nhận cách viết tương đương (7 và bảy…).') + '</p></div>'
      + qBoxHtml(src)
      + '<label for="bkSound">Âm thanh và hiệu ứng</label><select id="bkSound"><option value="1"' + (cfg.sound ? ' selected' : '') + '>🔊 Bật</option><option value="0"' + (cfg.sound ? '' : ' selected') + '>🔇 Tắt</option></select>'
      + '<label for="bkCount">Số câu (khi dùng bộ trong Kho)</label><select id="bkCount">' + ['5', '10', '15', 'all'].map(function (v) { return '<option value="' + v + '"' + (cfg.count === v ? ' selected' : '') + '>' + (v === 'all' ? 'Tất cả' : v + ' câu') + '</option>'; }).join('') + '</select></div>'
      + '<div class="bk-box"><h3 style="margin-top:0">Số thẻ của học sinh (' + r.length + ' em)</h3>' + (r.length ? '<div class="bk-grid">' + r.map(function (s) { return '<div class="bk-st"><i>' + s.no + '</i><span class="nm">' + esc(s.name) + '</span></div>'; }).join('') + '</div>' : '<p>Lớp chưa có danh sách học sinh. Vào mục Lớp học để nhập trước.</p>')
      + '<div class="bk-row"><button class="btn color" data-bk="start"' + (r.length ? '' : ' disabled') + '>▶ Bắt đầu</button></div></div></div>';
  }
  function playHtml() {
    return '<div class="bk-game"><div class="page-title"><div><h2>🧑‍🏫 Bảng con thông minh</h2><p>' + esc(className()) + ' · ' + esc(S.sourceName) + '</p></div><div class="toolbar"><button class="btn soft" data-bk="finish">Kết thúc</button></div></div>'
      + '<div class="bk-stage"><section><div class="bk-box"><div class="bk-head"><span id="bkNo"></span><span id="bkBusy"></span></div><div class="bk-q" id="bkQ"></div><div id="bkAnsWrap"></div>'
      + '<div class="bk-row"><button class="btn color" data-bk="cam" id="bkCamBtn">📷 Mở camera</button><button class="btn color" data-bk="snap" id="bkSnap" style="display:none">📸 Chụp</button>'
      + '<label class="btn soft" style="cursor:pointer">🖼 Chọn ảnh<input type="file" id="bkFile" accept="image/*" capture="environment" multiple hidden></label>'
      + '<button class="btn soft" data-bk="show" id="bkShowBtn">👁 Hiện đáp án</button><button class="btn color" data-bk="next" id="bkNext">Câu tiếp theo ▶</button><button class="btn soft" data-bk="newq" title="Thêm câu hỏi nghĩ ra tại lớp">＋ Câu mới</button></div><div id="bkAddBox"></div>'
      + '<div class="bk-cam" id="bkCam" style="display:none"><video id="bkVideo" autoplay playsinline muted></video><div id="bkFlash"></div></div><div class="bk-shots" id="bkShots"></div></div></section>'
      + '<aside><div class="bk-box bk-phone"><div class="qr" data-bk-qr title="Bấm để phóng to" data-bk="qr"></div><div><b>📱 Chụp bằng điện thoại</b><p data-bk-link></p><p class="bk-tip">Quét mã, chụp lớp trên điện thoại, ảnh tự gửi về đây. Mã phòng <b data-bk-code></b></p><button class="btn soft" data-bk="qr">⛶ Mã QR lớn</button></div></div>'
      + '<div class="bk-box"><div class="bk-sum" id="bkSum"></div><div class="bk-grid" id="bkGrid"></div><p class="bk-tip">Bấm vào tên để đổi: đúng → sai → chưa có. Viền cam: AI chưa chắc, nên xem lại.</p></div></aside></div></div>';
  }
  function paint() {
    var g = games(); if (!g || !S) return;
    if (S.phase === 'end') { g.innerHTML = endHtml(); return; }
    if (!doc.getElementById('bkQ')) { g.innerHTML = playHtml(); setTimeout(paintLink, 0); }
    var q = S.questions[S.q], res = S.res[S.q] || {}, shots = S.photos[S.q] || [];
    doc.getElementById('bkNo').textContent = 'Câu ' + (S.q + 1) + '/' + S.questions.length;
    doc.getElementById('bkBusy').textContent = busy ? '⏳ AI đang đọc ' + busy + ' ảnh…' : '';
    var qe = doc.getElementById('bkQ'); if (qe.dataset.k !== String(S.q)) { qe.dataset.k = String(S.q); qe.textContent = q.text; }
    var cnt = { A: 0, B: 0, C: 0, D: 0 }; Object.keys(res).forEach(function (k) { if (cnt[res[k].read] != null) cnt[res[k].read]++; });
    doc.getElementById('bkAnsWrap').innerHTML = (S.mode === 'abcd' && q.options ? '<div class="bk-opts">' + q.options.map(function (o, i) { return '<div class="bk-opt' + (S.show && i === q.correct ? ' right' : '') + '"><b>' + LET[i] + '</b><span>' + esc(o) + '</span><em>' + (cnt[LET[i]] || '') + '</em></div>'; }).join('') + '</div>' : '')
      + (S.show ? 'Đáp án: <span class="bk-ans">' + (S.mode === 'abcd' ? LET[q.correct] + '. ' : '') + esc(q.answer) + '</span>' : '');
    doc.getElementById('bkShowBtn').textContent = S.show ? '🙈 Ẩn đáp án' : '👁 Hiện đáp án';
    doc.getElementById('bkNext').textContent = S.q + 1 >= S.questions.length ? 'Xem kết quả ▶' : 'Câu tiếp theo ▶';
    var cam = doc.getElementById('bkCam'), v = doc.getElementById('bkVideo');
    cam.style.display = stream ? '' : 'none'; doc.getElementById('bkSnap').style.display = stream ? '' : 'none';
    doc.getElementById('bkCamBtn').textContent = stream ? '✖ Tắt camera' : '📷 Mở camera';
    if (stream && v.srcObject !== stream) v.srcObject = stream;
    doc.getElementById('bkShots').innerHTML = shots.map(function (p, i) { return '<div class="bk-shot ' + p.state + '"><img src="' + p.url + '" alt="Ảnh ' + (i + 1) + '"><span>' + (p.state === 'wait' ? '⏳ Đang đọc…' : p.state === 'err' ? '⚠ ' + esc(p.err) : (p.from === 'phone' ? '📱 ' : '') + '✓ Đọc được ' + p.n + ' bảng') + '</span></div>'; }).join('');
    var ok = 0, bad = 0;
    doc.getElementById('bkGrid').innerHTML = S.roster.map(function (s) {
      var x = S.hold && S.hold[s.no] ? null : res[s.no]; if (x) { if (x.ok) ok++; else bad++; }
      var cls = x ? (x.ok ? ' ok' : ' bad') + (x.sure === false && x.by !== 'gv' ? ' unsure' : '') : '';
      return '<button type="button" class="bk-st' + cls + '" data-bk-st="' + s.no + '"><i>' + s.no + '</i><span><span class="nm">' + esc(s.name) + '</span>' + (x ? '<span class="rd">' + (x.read ? '“' + esc(x.read) + '”' : '') + (x.ok ? ' ✓' : ' ✗') + '</span>' : '') + '</span></button>';
    }).join('');
    doc.getElementById('bkSum').innerHTML = '<span style="color:#15803d">✓ <b>' + ok + '</b> đúng</span><span style="color:#b91c1c">✗ <b>' + bad + '</b> sai</span><span style="color:#64748b">⏳ <b>' + (S.roster.length - ok - bad) + '</b> chưa có</span>';
  }
  function endHtml() {
    var n = S.questions.length;
    var rows = S.roster.map(function (s) {
      var right = 0, marks = S.questions.map(function (q, i) { var x = (S.res[i] || {})[s.no]; if (!x) return '<td style="color:#94a3b8">–</td>'; if (x.ok) right++; return '<td style="color:' + (x.ok ? '#15803d' : '#b91c1c') + '" title="' + esc(x.read) + '">' + (x.ok ? '✓' : '✗') + '</td>'; }).join('');
      return { s: s, right: right, html: marks, done: S.questions.some(function (q, i) { return (S.res[i] || {})[s.no]; }) };
    });
    S.rows = rows;
    var tot = 0, okc = 0; S.questions.forEach(function (q, i) { var r = S.res[i] || {}; Object.keys(r).forEach(function (k) { tot++; if (r[k].ok) okc++; }); });
    S.pct = tot ? Math.round(okc / tot * 100) : 0;
    var ranked = rows.filter(function (r) { return r.right > 0; }).sort(function (a, b) { return b.right - a.right || a.s.no - b.s.no; }), top = ranked.slice(0, 3);
    var same = top.length ? ranked.slice(3).filter(function (r) { return r.right === top[top.length - 1].right; }) : [];
    var order = [[top[1], 'p2', '🥈'], [top[0], 'p1', '🥇'], [top[2], 'p3', '🥉']];
    var podium = top.length ? '<div class="bk-box"><h3 style="margin:0 0 6px;text-align:center">🏆 Vinh danh</h3><div class="bk-podium">' + order.filter(function (o) { return o[0]; }).map(function (o) { return '<div class="bk-pod ' + o[1] + '"><div class="nm">' + o[2] + ' ' + esc(o[0].s.name) + '</div><div class="sc">' + o[0].right + '/' + n + ' câu đúng</div><div class="bx">' + (o[1] === 'p1' ? '1' : o[1] === 'p2' ? '2' : '3') + '</div></div>'; }).join('') + '</div>'
      + (same.length ? '<p style="text-align:center;margin:8px 0 0;font-weight:700">🌟 Cùng đạt ' + top[top.length - 1].right + '/' + n + ': ' + same.slice(0, 20).map(function (r) { return esc(r.s.name); }).join(', ') + (same.length > 20 ? ' và ' + (same.length - 20) + ' bạn khác' : '') + '</p>' : '')
      + '<p class="bk-praise">' + esc(className()) + ' đúng ' + S.pct + '% – ' + (S.pct >= 90 ? 'Tuyệt vời! 🌟' : S.pct >= 70 ? 'Rất giỏi! 👏' : S.pct >= 50 ? 'Cố gắng tốt! 💪' : 'Cùng ôn lại nhé! 💡') + '</p></div>' : '';
    return '<div class="bk-game bk-end"><div class="page-title"><div><h2>🧑‍🏫 Bảng con thông minh · Kết quả</h2><p>' + esc(className()) + ' · ' + esc(S.sourceName) + '</p></div><div class="toolbar"><button class="btn color" data-bk="csv">⇩ Tải bảng kết quả (Excel)</button>' + (S.questions.some(function (q) { return q.added; }) ? '<button class="btn soft" data-bk="saveadded"' + (S.savedAdded ? ' disabled>✓ Đã lưu vào Kho' : '>💾 Lưu ' + S.questions.filter(function (q) { return q.added; }).length + ' câu vừa thêm vào Kho') + '</button>' : '') + '<button class="btn soft" data-bk="again">↻ Chơi lại</button><button class="btn soft" onclick="gameBack()">← Thư viện</button></div></div>'
      + podium + '<div class="bk-box" style="overflow:auto"><table><thead><tr><th>Thẻ</th><th>Học sinh</th><th>Đúng</th>' + S.questions.map(function (q, i) { return '<th title="' + esc(q.text) + '">C' + (i + 1) + '</th>'; }).join('') + '</tr></thead><tbody>'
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
  /* Ô dán nhiều câu chỉ được đọc khi chính nó đổi, bấm Cập nhật hoặc Bắt đầu: vẽ lại khung lúc ô cũ đang bị gỡ không được ghi đè câu vừa thêm. */
  function collect(withOwn) {
    var o = withOwn ? doc.getElementById('bkOwn') : null, c = doc.getElementById('bkCount'), md = doc.getElementById('bkMode');
    if (o) cfg.own = o.value; if (c) cfg.count = c.value; if (md) cfg.mode = md.value === 'abcd' ? 'abcd' : 'text'; var sd = doc.getElementById('bkSound'); if (sd) cfg.sound = sd.value !== '0';
    var ag = doc.getElementById('bkAiGrade'), as = doc.getElementById('bkAiSubject'), at = doc.getElementById('bkAiTopic'), ac = doc.getElementById('bkAiCount');
    if (ag) cfg.ai.grade = ag.value; if (as) cfg.ai.subject = as.value; if (at) cfg.ai.topic = at.value.trim().slice(0, 200); if (ac) cfg.ai.count = ac.value;
    write(SKEY, cfg);
  }
  function begin() {
    collect(true);
    var src = source(), r = roster();
    if (!src.list.length) { toast('Chưa có câu hỏi. Hãy nhập câu hỏi theo dạng “Câu hỏi | Đáp án”.'); return; }
    if (!r.length) { toast('Lớp chưa có danh sách học sinh.'); return; }
    var n = cfg.count === 'all' || ownList().length ? src.list.length : Math.min(src.list.length, Number(cfg.count) || 10);
    S = { mode: cfg.mode, questions: src.list.slice(0, n), sourceName: src.name, roster: r, q: 0, phase: 'answer', res: {}, photos: {}, show: false };
    win.classroomGame = { type: TYPE, started: true };
    var g = games(); if (g) g.innerHTML = playHtml(); paint(); tone('start');
    ensureLink().then(function () { pushState(); paintLink(); }).catch(function () { doc.querySelectorAll('[data-bk-link]').forEach(function (el) { el.textContent = 'Chưa tải được bộ kết nối (kiểm tra mạng).'; }); });
  }
  function next() {
    if (!S) return;
    if (busy && !win.confirm('AI vẫn đang đọc ảnh. Chuyển câu thì kết quả đang đọc sẽ bị bỏ. Vẫn chuyển?')) return;
    if (S.q + 1 >= S.questions.length) { finish(); return; }
    S.q++; S.show = false; S.hold = {}; S.adding = false; stopFx(); tone('start'); paint(); addBox(); pushState();
  }
  function finish() { if (!S) return; stopCam(); S.phase = 'end'; paint(); pushState(); setTimeout(closeLink, 4000); try { var gm = games(); if (gm && gm.scrollIntoView && !doc.body.classList.contains('hmv-game-full')) gm.scrollIntoView({ block: 'start' }); else win.scrollTo(0, 0); } catch (e) {} setTimeout(fxEnd, 150); }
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
    if (!doc.getElementById('bkQ')) g.innerHTML = playHtml();
    paint();
  }

  doc.addEventListener('click', function (e) {
    if (game().type !== TYPE) return;
    var del = e.target.closest('[data-bk-del]'); if (del && !S) { removeOwn(Number(del.dataset.bkDel)); return; }
    var st = e.target.closest('[data-bk-st]'); if (st && S && S.phase === 'answer') { toggle(Number(st.dataset.bkSt)); return; }
    var b = e.target.closest('[data-bk]'); if (!b) return;
    var act = b.dataset.bk;
    if (act === 'start') begin();
    else if (act === 'add') addTyped();
    else if (act === 'tab') { collect(); tab = b.dataset.tab === 'ai' ? 'ai' : 'type'; render(); }
    else if (act === 'ai') { if (!aiBusy) runAi(); }
    else if (act === 'ppct') openPpct();
    else if (act === 'aikey') { var A = ai(); if (A && A.open) A.open('setup'); }
    else if (act === 'save') saveOwn();
    else if (act === 'clear') { if (win.confirm('Xóa hết ' + ownList().length + ' câu tự tạo? (Bộ đã lưu trong Kho vẫn còn.)')) { cfg.own = ''; write(SKEY, cfg); saved = null; render(); } }
    else if (act === 'paste') { collect(true); saved = null; render(); }
    else if (act === 'newq') { S.adding = !S.adding; addBox(); }
    else if (act === 'midadd') addMid(false);
    else if (act === 'midnow') addMid(true);
    else if (act === 'midclose') { S.adding = false; addBox(); }
    else if (act === 'saveadded') saveAdded();
    else if (act === 'cam') { if (stream) { stopCam(); paint(); } else openCam(); }
    else if (act === 'snap') snap();
    else if (act === 'show') { S.show = !S.show; S.hold = {}; paint(); if (S.show) fxShow(); }
    else if (act === 'next') next();
    else if (act === 'finish') { if (win.confirm('Kết thúc và xem kết quả?')) finish(); }
    else if (act === 'csv') exportCsv();
    else if (act === 'qr') bigQr();
    else if (act === 'again') { closeLink(); stopFx(); S = null; win.classroomGame = { type: TYPE, started: false }; render(); }
  });
  doc.addEventListener('change', function (e) {
    if (game().type !== TYPE) return;
    if (e.target.id === 'bkFile') {
      var files = Array.prototype.slice.call(e.target.files || []).slice(0, 4); e.target.value = '';
      files.forEach(function (f) { fileToData(f).then(addPhoto).catch(function () { toast('Không đọc được ảnh ' + f.name); }); });
    } else if (e.target.id === 'bkMode') { collect(); render(); }
    else if (e.target.id === 'bkOwn') { collect(true); saved = null; }
    else if (/^bk/.test(e.target.id)) collect();
  });
  doc.addEventListener('keydown', function (e) {
    if (game().type !== TYPE || e.key !== 'Enter' || e.isComposing) return;
    var id = e.target && e.target.id || '';
    if (/^bkNew/.test(id) && !S) { e.preventDefault(); if (id === 'bkNewQ' && !abcd() && !String(doc.getElementById('bkNewA').value || '').trim()) doc.getElementById('bkNewA').focus(); else addTyped(); }
    else if (/^bkMid/.test(id) && S) { e.preventDefault(); addMid(false); }
    else if (id === 'bkAiTopic' && !S) { e.preventDefault(); if (!aiBusy) runAi(); }
  });
  doc.addEventListener('keydown', function (e) {
    if (game().type !== TYPE || !S || S.phase !== 'answer' || !stream) return;
    var tag = e.target && e.target.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === ' ' && !e.repeat) { e.preventDefault(); snap(); }
  });

  /* ---------- Gắn vào thư viện trò chơi ---------- */
  try {
    var GAME = { type: TYPE, icon: '🧑‍🏫', title: 'Bảng con thông minh', desc: 'Học sinh viết đáp án lên bảng con, giáo viên chụp lớp, AI đọc chữ viết tay và chấm cả lớp.', tags: ['Cá nhân', 'Luyện tập', 'Củng cố'] };
    if (win.hmvGames) win.hmvGames.register(GAME, 'paper-mode');
    else if (Array.isArray(win.classroomGames) && !win.classroomGames.some(function (g) { return g.type === TYPE; }))
      win.classroomGames.splice(Math.max(0, win.classroomGames.findIndex(function (g) { return g.type === 'paper-mode'; }) + 1), 0, GAME);
  } catch (e) {}
  var baseSetup = win.gameSetup, baseRender = win.renderGames, baseStart = win.gameStart, baseBack = win.gameBack, baseOpen = win.openView;
  win.gameSetup = function (t) { if (t === TYPE) { stopCam(); closeLink(); S = null; win.classroomGame = { type: TYPE, started: false }; render(); return; } if (game().type === TYPE) { stopCam(); closeLink(); S = null; } return baseSetup.apply(this, arguments); };
  win.renderGames = function () { if (game().type === TYPE) { render(); return; } var out = baseRender.apply(this, arguments); decorate(); return out; };
  win.gameStart = function () { if (game().type === TYPE) { if (!S) begin(); return; } return baseStart.apply(this, arguments); };
  if (typeof baseBack === 'function') win.gameBack = function () { if (game().type === TYPE) { stopCam(); closeLink(); stopFx(); S = null; } return baseBack.apply(this, arguments); };
  if (typeof baseOpen === 'function') win.openView = function (id) { if (id !== 'games' && game().type === TYPE) { stopCam(); closeLink(); S = null; win.classroomGame = { type: null, started: false }; } var out = baseOpen.apply(this, arguments); if (id === 'games') setTimeout(decorate, 0); return out; };
  function decorate() {
    var g = games(); if (!g) return;
    Array.prototype.forEach.call(g.querySelectorAll('.game-library-card'), function (card) {
      var h = card.querySelector('h3'); if (!h || h.textContent.trim() !== 'Bảng con thông minh' || card.dataset.bk) return;
      card.dataset.bk = '1';
      var tags = card.querySelectorAll('.game-tags span'); if (tags[0]) tags[0].textContent = '👥 Cả lớp'; if (tags[1]) tags[1].textContent = '🤖 AI đọc chữ · cần khóa Gemini';
    });
  }
  /* Thư viện đã vẽ trước khi tệp này chạy: vẽ lại một lần để có thẻ Bảng con thông minh. */
  function redraw() { try { if (!game().type && typeof win.renderGames === 'function' && doc.querySelector('#games .game-library')) win.renderGames(); } catch (e) {} decorate(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', redraw); else setTimeout(redraw, 0);

  win.hmvBangCon = { _isEnglishQ: isEnglishQ, state: function () { return S; }, addPhoto: addPhoto, toggle: toggle, ownList: ownList };
})();
