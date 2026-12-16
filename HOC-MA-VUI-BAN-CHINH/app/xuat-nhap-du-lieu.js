/* BAN-CHINH 2.83 · Xuất / Nhập toàn bộ dữ liệu (16/12/2026).
 *
 * - Một tệp .json gồm: mọi lớp và danh sách học sinh (tk_workspace_…), danh mục lớp tự thêm (tk_classmeta_…),
 *   dữ liệu kiểu cũ (tk_students, tk_scores, tk_questions) và toàn bộ Kho câu hỏi (IndexedDB questionSets,
 *   trừ bộ mẫu "mau-…"). Cùng phạm vi với đồng bộ QR (dong-bo.js).
 * - Nhập có hai cách:
 *   + Gộp (mặc định): thêm lớp, học sinh, bộ câu hỏi chưa có; lớp đã có thì thêm học sinh chưa có tên;
 *     lớp đang chỉ có 32 tên mẫu thì thay bằng danh sách trong tệp; bộ câu hỏi trùng mã thì giữ bản sửa sau cùng.
 *   + Thay thế: xóa dữ liệu lớp và Kho câu hỏi trên máy rồi ghi dữ liệu trong tệp (bộ mẫu giữ nguyên).
 * - Trước khi ghi, app giữ một bản "trước khi nhập" trong IndexedDB riêng (hmv-xuat-nhap) để bấm Hoàn tác.
 * - Tệp của máy khác (mã giáo viên khác) được chuyển về mã giáo viên của máy này, để lớp hiện đúng ngay.
 * - Đọc được cả tệp sao lưu JSON cũ ({students, scoreData, questionData}: vào lớp đang chọn)
 *   và tệp một bộ câu hỏi của Kho (HMV-question-set-v1).
 * - Không đổi, không xóa khóa lưu trữ cũ.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) { root.HmvXuatNhap = api; api.install(); }
})(typeof window !== 'undefined' ? window : null, function (win) {
  'use strict';

  var FORMAT = 'hmv-toan-bo-du-lieu';
  /* 2.84: kèm hmv_mau_da_xoa (bộ mẫu đã xóa); khi Gộp thì hợp hai danh sách. */
  var LS_DATA = /^(tk_workspace_|tk_classmeta_)|^(tk_students|tk_scores|tk_questions|hmv_mau_da_xoa)$/;
  var UNDO_DB = 'hmv-xuat-nhap';

  /* ---------- Phần thuần (kiểm thử được trong Node) ---------- */
  function parseJson(v) { try { return JSON.parse(v); } catch (e) { return null; } }
  function normName(n) { return String(n || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function isDemoSet(s) { return s && /^mau-/.test(String(s.id)); }
  function enc(v) { return encodeURIComponent(v); }
  function wsKey(u, y, c) { return 'tk_workspace_' + enc(u) + '_' + enc(y) + '_' + enc(c); }

  /* Đếm để hiện cho thầy cô xem trước. */
  function summarize(data) {
    var classes = 0, kids = 0, sets = 0, qs = 0;
    Object.keys(data.ls || {}).forEach(function (k) {
      if (k.indexOf('tk_workspace_') !== 0) return;
      var x = parseJson(data.ls[k]); if (!x || !Array.isArray(x.students)) return;
      classes++; kids += x.students.length;
    });
    (data.questionSets || []).forEach(function (s) { if (!s || isDemoSet(s)) return; sets++; qs += Array.isArray(s.questions) ? s.questions.length : 0; });
    return { classes: classes, students: kids, sets: sets, questions: qs };
  }

  /* Đọc tệp: trả về { ls, questionSets, kind } hoặc ném lỗi dễ hiểu. */
  function readFile(text, ctx) {
    var d = parseJson(text);
    if (!d || typeof d !== 'object') throw Error('Tệp này không phải tệp dữ liệu của Học mà vui.');
    if (d.format === FORMAT) {
      var ls = {}, src = d.localStorage || {};
      Object.keys(src).forEach(function (k) { if (LS_DATA.test(k) && typeof src[k] === 'string') ls[k] = src[k]; });
      var sets = (Array.isArray(d.questionSets) ? d.questionSets : []).filter(function (s) { return s && s.id != null && !isDemoSet(s) && Array.isArray(s.questions); });
      return { kind: 'full', ls: ls, questionSets: sets, createdAt: d.createdAt || '' };
    }
    if (d.format === 'HMV-question-set-v1' && d.set && Array.isArray(d.set.questions)) {
      return { kind: 'set', ls: {}, questionSets: [d.set], createdAt: d.exportedAt || '' };
    }
    if (Array.isArray(d.students)) { /* tệp "Tải file sao lưu" kiểu cũ: một lớp */
      if (!ctx || !ctx.userId) throw Error('Chưa biết lớp đang chọn để nhập tệp sao lưu cũ.');
      var one = {}; one[wsKey(ctx.userId, ctx.schoolYearId, ctx.classId)] = JSON.stringify({ userId: ctx.userId, schoolYearId: ctx.schoolYearId, gradeId: ctx.gradeId, classId: ctx.classId, students: d.students, scores: Array.isArray(d.scoreData) ? d.scoreData : [], questions: Array.isArray(d.questionData) ? d.questionData : [], updatedAt: d.exportedAt || new Date().toISOString() });
      return { kind: 'old', ls: one, questionSets: [], createdAt: d.exportedAt || '' };
    }
    throw Error('Tệp này không phải tệp dữ liệu của Học mà vui.');
  }

  /* Tệp từ máy khác: đổi mã giáo viên trong khóa lớp sang mã của máy này. */
  function remapUser(ls, userId) {
    if (!userId) return ls;
    var out = {}, owners = {};
    Object.keys(ls).forEach(function (k) {
      if (k.indexOf('tk_workspace_') !== 0) return;
      var x = parseJson(ls[k]); if (x && x.userId != null) owners[x.userId] = 1;
    });
    Object.keys(ls).forEach(function (k) {
      var v = ls[k];
      if (k.indexOf('tk_workspace_') === 0) {
        var x = parseJson(v);
        if (x && x.userId != null && x.schoolYearId != null && x.classId != null) { x.userId = userId; out[wsKey(userId, x.schoolYearId, x.classId)] = JSON.stringify(x); return; }
      } else if (k.indexOf('tk_classmeta_') === 0) {
        var hit = Object.keys(owners).filter(function (u) { return k.indexOf('tk_classmeta_' + enc(u) + '_') === 0; })[0];
        if (hit != null) { out['tk_classmeta_' + enc(userId) + '_' + k.slice(('tk_classmeta_' + enc(hit) + '_').length)] = v; return; }
      }
      out[k] = v;
    });
    return out;
  }

  /* Gộp hai bản ghi một lớp. demo: danh sách tên mẫu của app. */
  function mergeWorkspace(localStr, fileStr, demo) {
    var a = parseJson(localStr), b = parseJson(fileStr);
    if (!a || !Array.isArray(a.students)) return { value: fileStr, added: b && Array.isArray(b.students) ? b.students.length : 0, replacedDemo: false };
    if (!b || !Array.isArray(b.students)) return { value: localStr, added: 0, replacedDemo: false };
    var demoSet = {}; (demo || []).forEach(function (n) { demoSet[normName(n)] = 1; });
    var onlyDemo = a.students.length > 0 && (demo || []).length > 0 && a.students.every(function (s) { return s && demoSet[normName(s.name)]; });
    var out = Object.assign({}, a), added = 0;
    if (onlyDemo && b.students.length) { out.students = b.students.slice(); added = b.students.length; }
    else {
      var have = {}; a.students.forEach(function (s) { have[normName(s && s.name)] = 1; });
      out.students = a.students.slice();
      b.students.forEach(function (s) { var n = normName(s && s.name); if (n && !have[n]) { have[n] = 1; out.students.push(s); added++; } });
    }
    var qh = {}, ql = Array.isArray(a.questions) ? a.questions.slice() : [];
    ql.forEach(function (q) { qh[JSON.stringify(q)] = 1; });
    (Array.isArray(b.questions) ? b.questions : []).forEach(function (q) { var h = JSON.stringify(q); if (!qh[h]) { qh[h] = 1; ql.push(q); } });
    out.questions = ql;
    if ((!Array.isArray(a.scores) || !a.scores.length) && Array.isArray(b.scores)) out.scores = b.scores;
    out.updatedAt = new Date().toISOString();
    return { value: JSON.stringify(out), added: added, replacedDemo: onlyDemo && b.students.length > 0 };
  }

  /* Kế hoạch ghi: so dữ liệu trên máy (local) với tệp (file).
   * Trả về { setLs:{k:v}, removeLs:[k], putSets:[set], deleteSets:[id], report } — chưa ghi gì. */
  function plan(local, file, mode, demo) {
    var setLs = {}, removeLs = [], putSets = [], deleteSets = [];
    var r = { newClasses: 0, studentsAdded: 0, demoReplaced: 0, setsAdded: 0, setsUpdated: 0, setsKept: 0 };
    var localSets = {}; (local.questionSets || []).forEach(function (s) { if (s && !isDemoSet(s)) localSets[String(s.id)] = s; });
    if (mode === 'replace') {
      Object.keys(local.ls).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(file.ls, k)) removeLs.push(k); });
      Object.keys(file.ls).forEach(function (k) { setLs[k] = file.ls[k]; });
      Object.keys(localSets).forEach(function (id) { deleteSets.push(localSets[id].id); });
      putSets = file.questionSets.slice();
      var s = summarize({ ls: file.ls, questionSets: file.questionSets });
      r.newClasses = s.classes; r.studentsAdded = s.students; r.setsAdded = s.sets;
    } else {
      Object.keys(file.ls).forEach(function (k) {
        var have = Object.prototype.hasOwnProperty.call(local.ls, k) ? local.ls[k] : null;
        if (k.indexOf('tk_workspace_') === 0) {
          if (have == null) { setLs[k] = file.ls[k]; r.newClasses++; var x = parseJson(file.ls[k]); r.studentsAdded += x && Array.isArray(x.students) ? x.students.length : 0; return; }
          var m = mergeWorkspace(have, file.ls[k], demo);
          if (m.value !== have) setLs[k] = m.value;
          r.studentsAdded += m.added; if (m.replacedDemo) r.demoReplaced++;
        } else if (k === 'hmv_mau_da_xoa') {
          var arr = function (v) { v = parseJson(v); return Array.isArray(v) ? v : []; }, u = arr(have).concat(arr(file.ls[k])).map(String).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort();
          if (JSON.stringify(u) !== have) setLs[k] = JSON.stringify(u);
        } else if (have == null) setLs[k] = file.ls[k];
      });
      file.questionSets.forEach(function (s) {
        var mine = localSets[String(s.id)];
        if (!mine) { putSets.push(s); r.setsAdded++; return; }
        if (JSON.stringify(mine) === JSON.stringify(s)) { r.setsKept++; return; }
        var tf = String(s.updatedAt || s.createdAt || ''), tl = String(mine.updatedAt || mine.createdAt || '');
        if (tf > tl) { putSets.push(s); r.setsUpdated++; } else r.setsKept++;
      });
    }
    return { setLs: setLs, removeLs: removeLs, putSets: putSets, deleteSets: deleteSets, report: r };
  }

  var api = { FORMAT: FORMAT, LS_DATA: LS_DATA, summarize: summarize, readFile: readFile, remapUser: remapUser, mergeWorkspace: mergeWorkspace, plan: plan, install: install };
  if (!win || !win.document) return api;

  /* ---------- Phần chạy trong trình duyệt ---------- */
  var doc = win.document, picked = null;

  function toast(m) { if (typeof win.showToast === 'function') win.showToast(m); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ctx() { try { return typeof win.getCurrentClassContext === 'function' ? win.getCurrentClassContext() : parseJson(win.localStorage.getItem('tk_active_workspace')); } catch (e) { return null; } }
  function demoNames() { try { return Array.isArray(win.defaultStudents) ? win.defaultStudents : (typeof defaultStudents !== 'undefined' ? defaultStudents : []); } catch (e) { return []; } } // eslint-disable-line no-undef
  function qdb() { var d = win.audioDB; return d && d.objectStoreNames && d.objectStoreNames.contains('questionSets') ? d : null; }
  function when(tx) { return new Promise(function (ok, no) { tx.oncomplete = function () { ok(); }; tx.onerror = tx.onabort = function () { no(tx.error || Error('Không ghi được Kho câu hỏi.')); }; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function stamp(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '_' + pad(d.getHours()) + 'h' + pad(d.getMinutes()); }
  function viTime(iso) { var d = new Date(iso); return isNaN(d) ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' ngày ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }

  function readLocal() {
    var ls = {}, i, k;
    for (i = 0; i < win.localStorage.length; i++) { k = win.localStorage.key(i); if (LS_DATA.test(k)) ls[k] = win.localStorage.getItem(k); }
    var d = qdb(); if (!d) return Promise.reject(Error('Kho câu hỏi trên máy chưa sẵn sàng, thầy cô thử lại sau vài giây.'));
    return new Promise(function (ok, no) {
      var r = d.transaction('questionSets').objectStore('questionSets').getAll();
      r.onsuccess = function () { ok({ ls: ls, questionSets: (r.result || []).filter(function (s) { return s && s.id != null && !isDemoSet(s); }) }); };
      r.onerror = function () { no(r.error || Error('Không đọc được Kho câu hỏi.')); };
    });
  }

  /* Bản trước khi nhập (để Hoàn tác). */
  function undoDb() { return new Promise(function (ok, no) { var q = win.indexedDB.open(UNDO_DB, 1); q.onupgradeneeded = function () { q.result.createObjectStore('snap', { keyPath: 'id' }); }; q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; }); }
  function undoPut(v) { return undoDb().then(function (d) { var tx = d.transaction('snap', 'readwrite'); tx.objectStore('snap').put(v); return when(tx).then(function () { d.close(); }); }); }
  function undoGet() { return undoDb().then(function (d) { return new Promise(function (ok) { var r = d.transaction('snap').objectStore('snap').get('truoc-khi-nhap'); r.onsuccess = function () { d.close(); ok(r.result || null); }; r.onerror = function () { d.close(); ok(null); }; }); }).catch(function () { return null; }); }
  function undoDel() { return undoDb().then(function (d) { var tx = d.transaction('snap', 'readwrite'); tx.objectStore('snap').delete('truoc-khi-nhap'); return when(tx).then(function () { d.close(); }); }); }

  function applyPlan(p) {
    p.removeLs.forEach(function (k) { win.localStorage.removeItem(k); });
    Object.keys(p.setLs).forEach(function (k) { win.localStorage.setItem(k, p.setLs[k]); });
    if (!p.putSets.length && !p.deleteSets.length) return Promise.resolve();
    var tx = qdb().transaction('questionSets', 'readwrite'), st = tx.objectStore('questionSets');
    p.deleteSets.forEach(function (id) { st.delete(id); });
    p.putSets.forEach(function (s) { st.put(s); });
    return when(tx);
  }

  function refreshApp() {
    try { if (typeof win.hmvReloadWorkspace === 'function') win.hmvReloadWorkspace(); } catch (e) {}
    ['renderStudents', 'renderAttendance', 'renderScores'].forEach(function (f) { try { if (typeof win[f] === 'function') win[f](); } catch (e) {} });
    try { if (typeof win.questionBankLoad === 'function') win.questionBankLoad(); } catch (e) {}
    win.setTimeout(function () { try { if (win.hmvKho && typeof win.hmvKho.syncHidden === 'function') win.hmvKho.syncHidden(); } catch (e) {} }, 350);
    win.setTimeout(function () {
      ['questions', 'games', 'dashboard'].forEach(function (id) {
        var v = doc.getElementById(id), f = { questions: 'renderQuestions', games: 'renderGames', dashboard: 'renderDashboard' }[id];
        try { if (v && v.classList.contains('active') && typeof win[f] === 'function') win[f](); } catch (e) {}
      });
    }, 300);
  }

  /* Xuất */
  function exportAll() {
    return readLocal().then(function (local) {
      var cache = '';
      try { cache = (doc.querySelector('meta[name="hmv-version"]') || {}).content || ''; } catch (e) {}
      var payload = { format: FORMAT, version: 1, createdAt: new Date().toISOString(), app: 'Học mà vui – bản trường', build: cache, summary: summarize(local), localStorage: local.ls, questionSets: local.questionSets };
      var name = 'HOC-MA-VUI-du-lieu-' + stamp() + '.json';
      var blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      return { blob: blob, name: name, summary: payload.summary };
    });
  }
  function download(out) {
    var url = URL.createObjectURL(out.blob), a = doc.createElement('a');
    a.href = url; a.download = out.name; doc.body.appendChild(a); a.click(); a.remove();
    win.setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }
  function countText(s) { return s.classes + ' lớp · ' + s.students + ' học sinh · ' + s.sets + ' bộ câu hỏi (' + s.questions + ' câu)'; }

  /* Nhập */
  function importPicked(mode) {
    if (!picked) return Promise.reject(Error('Thầy cô chọn tệp dữ liệu trước.'));
    var file = picked;
    return readLocal().then(function (local) {
      var c = ctx(), data = { ls: remapUser(file.ls, c && c.userId), questionSets: file.questionSets };
      var p = plan(local, data, mode, demoNames());
      var snap = { id: 'truoc-khi-nhap', at: new Date().toISOString(), mode: mode, ls: local.ls, questionSets: local.questionSets };
      return undoPut(snap).then(function () { return applyPlan(p); }).then(function () { refreshApp(); return p.report; });
    });
  }
  function undoLast() {
    return undoGet().then(function (snap) {
      if (!snap) throw Error('Không có lần nhập nào để hoàn tác.');
      return readLocal().then(function (now) {
        var p = { setLs: snap.ls, removeLs: Object.keys(now.ls).filter(function (k) { return !Object.prototype.hasOwnProperty.call(snap.ls, k); }), putSets: snap.questionSets, deleteSets: now.questionSets.map(function (s) { return s.id; }) };
        return applyPlan(p);
      }).then(function () { return undoDel(); }).then(function () { refreshApp(); return snap; });
    });
  }

  /* ---------- Giao diện ---------- */
  var CSS = '#hmvDataModal{position:fixed;inset:0;z-index:2147483000;background:rgba(30,24,60,.45);display:flex;align-items:center;justify-content:center;padding:14px}' +
    '#hmvDataModal .xn-card{background:#fff;color:#282441;border-radius:18px;max-width:620px;width:100%;max-height:calc(100vh - 28px);overflow:auto;padding:20px 20px 16px;box-shadow:0 18px 50px rgba(40,30,90,.3);font-size:16px;line-height:1.45}' +
    '#hmvDataModal h2{margin:0 0 4px;font-size:22px}#hmvDataModal h3{margin:0 0 6px;font-size:18px}#hmvDataModal p{margin:4px 0}' +
    '#hmvDataModal .xn-box{border:1px solid #e3ddf2;border-radius:14px;padding:14px;margin:12px 0;background:#faf9fe}' +
    '#hmvDataModal .xn-muted{color:#6b6585;font-size:14px}#hmvDataModal .xn-count{font-weight:600}' +
    '#hmvDataModal .xn-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#hmvDataModal .xn-row>*{flex:1 1 180px}' +
    '#hmvDataModal button,#hmvDataModal label.xn-btn{font:inherit;border:0;border-radius:12px;padding:12px 14px;cursor:pointer;text-align:center;display:inline-block;box-sizing:border-box}' +
    '#hmvDataModal .xn-main{background:#6442b1;color:#fff;font-weight:600}#hmvDataModal .xn-soft{background:#ece7f8;color:#3d2f75}' +
    '#hmvDataModal .xn-warn{background:#fff1e6;color:#9a4a12}#hmvDataModal button:disabled{opacity:.45;cursor:default}' +
    '#hmvDataModal .xn-choice{display:flex;gap:10px;align-items:flex-start;border:2px solid #e3ddf2;border-radius:12px;padding:10px;margin:8px 0;cursor:pointer;background:#fff}' +
    '#hmvDataModal .xn-choice:has(input:checked){border-color:#6442b1;background:#f3effc}#hmvDataModal .xn-choice input{margin-top:4px;width:18px;height:18px}' +
    '#hmvDataModal .xn-status{margin-top:8px;padding:10px;border-radius:10px;background:#eef6ee;color:#235a2a;display:none}#hmvDataModal .xn-status.bad{background:#fdecec;color:#9b2c2c}#hmvDataModal .xn-status.show{display:block}' +
    '#hmvDataModal .xn-close{float:right;background:#f1eff7;color:#3d2f75;padding:6px 12px}' +
    '#hmvDataModal [hidden]{display:none!important}#hmvDataCard .toolbar{display:flex;gap:8px;flex-wrap:wrap}';

  function ensureStyle() { if (doc.getElementById('hmvDataStyle')) return; var s = doc.createElement('style'); s.id = 'hmvDataStyle'; s.textContent = CSS; doc.head.appendChild(s); }
  function status(text, bad) { var el = doc.getElementById('xnStatus'); if (!el) return; el.textContent = text; el.className = 'xn-status show' + (bad ? ' bad' : ''); }

  function close() { var m = doc.getElementById('hmvDataModal'); if (m) m.remove(); picked = null; }
  function open() {
    ensureStyle(); close();
    var m = doc.createElement('div'); m.id = 'hmvDataModal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Xuất và nhập toàn bộ dữ liệu');
    m.innerHTML = '<div class="xn-card"><button class="xn-close" id="xnClose" aria-label="Đóng">✕ Đóng</button>' +
      '<h2>⇅ Xuất / Nhập toàn bộ dữ liệu</h2><p class="xn-muted">Gồm mọi lớp, danh sách học sinh, điểm và toàn bộ Kho câu hỏi. Dùng để chuyển sang máy khác hoặc cất giữ phòng khi mất dữ liệu.</p>' +
      '<div class="xn-box"><h3>1. Xuất ra tệp</h3><p>Máy này đang có: <span class="xn-count" id="xnHere">đang đếm…</span></p>' +
      '<div class="xn-row"><button class="xn-main" id="xnExport">⬇ Tải tệp dữ liệu</button><button class="xn-soft" id="xnShare" hidden>📤 Gửi tệp (Zalo, Gmail…)</button></div>' +
      '<p class="xn-muted">Tệp .json lưu ở thư mục Tải xuống. Tệp có tên học sinh, thầy cô giữ cẩn thận.</p></div>' +
      '<div class="xn-box"><h3>2. Nhập từ tệp</h3><label class="xn-btn xn-soft" style="display:block">📂 Chọn tệp dữ liệu (.json)<input type="file" id="xnFile" accept=".json,application/json" hidden></label>' +
      '<div id="xnPicked" hidden><p>Tệp có: <span class="xn-count" id="xnFileCount"></span></p>' +
      '<label class="xn-choice"><input type="radio" name="xnMode" value="merge" checked><span><b>Gộp vào dữ liệu đang có</b> (nên dùng)<br><span class="xn-muted">Thêm lớp, học sinh, bộ câu hỏi chưa có. Không xóa gì trên máy này.</span></span></label>' +
      '<label class="xn-choice"><input type="radio" name="xnMode" value="replace"><span><b>Thay bằng dữ liệu trong tệp</b><br><span class="xn-muted">Xóa lớp và Kho câu hỏi đang có trên máy này, dùng đúng như trong tệp. Bộ câu hỏi mẫu giữ nguyên.</span></span></label>' +
      '<div class="xn-row"><button class="xn-main" id="xnImport">⬆ Nhập dữ liệu</button></div></div>' +
      '<div class="xn-row" id="xnUndoRow" hidden><button class="xn-warn" id="xnUndo">↩ Hoàn tác lần nhập gần nhất</button></div>' +
      '<p class="xn-muted" id="xnUndoNote" hidden></p></div>' +
      '<div class="xn-status" id="xnStatus" role="status" aria-live="polite"></div></div>';
    doc.body.appendChild(m);
    m.addEventListener('click', function (e) { if (e.target === m) close(); });
    doc.getElementById('xnClose').onclick = close;
    readLocal().then(function (l) { var el = doc.getElementById('xnHere'); if (el) el.textContent = countText(summarize(l)); }).catch(function (e) { var el = doc.getElementById('xnHere'); if (el) el.textContent = e.message; });
    refreshUndo();
    var shareBtn = doc.getElementById('xnShare');
    try { if (win.navigator.canShare && win.File && win.navigator.canShare({ files: [new File(['{}'], 'a.json', { type: 'application/json' })] })) shareBtn.hidden = false; } catch (e) {}
    doc.getElementById('xnExport').onclick = function () {
      exportAll().then(function (out) { download(out); status('Đã tải tệp ' + out.name + ' (' + countText(out.summary) + ').'); toast('Đã tải tệp dữ liệu'); }).catch(function (e) { status(e.message, true); });
    };
    shareBtn.onclick = function () {
      exportAll().then(function (out) { var f = new File([out.blob], out.name, { type: 'application/json' }); return win.navigator.share({ files: [f], title: out.name }).then(function () { status('Đã gửi tệp ' + out.name + '.'); }); })
        .catch(function (e) { if (e && e.name === 'AbortError') return; status('Chưa gửi được. Thầy cô bấm "Tải tệp dữ liệu" rồi gửi tệp trong thư mục Tải xuống.', true); });
    };
    doc.getElementById('xnFile').onchange = function (ev) {
      var f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (!f) return;
      picked = null; doc.getElementById('xnPicked').hidden = true;
      if (f.size > 60 * 1024 * 1024) { status('Tệp quá lớn (trên 60 MB), không phải tệp dữ liệu của app.', true); return; }
      var rd = new FileReader();
      rd.onload = function () {
        try {
          picked = readFile(String(rd.result || ''), ctx());
          var s = summarize(picked);
          doc.getElementById('xnFileCount').textContent = picked.kind === 'set' ? '1 bộ câu hỏi (' + s.questions + ' câu)' : countText(s);
          doc.getElementById('xnPicked').hidden = false;
          status('Đã đọc tệp ' + f.name + (picked.createdAt ? ', xuất lúc ' + viTime(picked.createdAt) : '') + '. Chọn cách nhập rồi bấm "Nhập dữ liệu".');
        } catch (e) { picked = null; status(e.message, true); }
      };
      rd.onerror = function () { status('Không đọc được tệp.', true); };
      rd.readAsText(f);
    };
    doc.getElementById('xnImport').onclick = function () {
      var modeEl = doc.querySelector('#hmvDataModal input[name="xnMode"]:checked'), mode = modeEl ? modeEl.value : 'merge';
      if (mode === 'replace' && !win.confirm('Thay toàn bộ lớp và Kho câu hỏi trên máy này bằng dữ liệu trong tệp?\nNếu cần, thầy cô bấm "Hoàn tác" để lấy lại.')) return;
      var btn = this; btn.disabled = true; status('Đang nhập…');
      importPicked(mode).then(function (r) {
        var parts = mode === 'replace'
          ? ['Đã thay bằng dữ liệu trong tệp: ' + r.newClasses + ' lớp, ' + r.studentsAdded + ' học sinh, ' + r.setsAdded + ' bộ câu hỏi.']
          : ['Đã gộp xong.', r.newClasses + ' lớp mới', r.studentsAdded + ' học sinh được thêm' + (r.demoReplaced ? ' (thay tên mẫu ở ' + r.demoReplaced + ' lớp)' : ''), r.setsAdded + ' bộ câu hỏi mới' + (r.setsUpdated ? ', ' + r.setsUpdated + ' bộ được cập nhật' : '') + (r.setsKept ? ', ' + r.setsKept + ' bộ đã có giữ nguyên' : '')];
        status(parts.join(mode === 'replace' ? '' : ' · ').replace('Đã gộp xong. · ', 'Đã gộp xong: '));
        toast('Đã nhập dữ liệu'); picked = null; doc.getElementById('xnPicked').hidden = true;
        readLocal().then(function (l) { var el = doc.getElementById('xnHere'); if (el) el.textContent = countText(summarize(l)); });
        refreshUndo();
      }).catch(function (e) { status('Chưa nhập được: ' + e.message, true); }).then(function () { btn.disabled = false; });
    };
    doc.getElementById('xnUndo').onclick = function () {
      if (!win.confirm('Đưa dữ liệu trên máy này về đúng như trước lần nhập gần nhất?')) return;
      undoLast().then(function (snap) { status('Đã hoàn tác. Dữ liệu trở về như lúc ' + viTime(snap.at) + '.'); toast('Đã hoàn tác lần nhập'); refreshUndo(); readLocal().then(function (l) { var el = doc.getElementById('xnHere'); if (el) el.textContent = countText(summarize(l)); }); })
        .catch(function (e) { status(e.message, true); });
    };
  }
  function refreshUndo() {
    undoGet().then(function (snap) {
      var row = doc.getElementById('xnUndoRow'), note = doc.getElementById('xnUndoNote'); if (!row) return;
      row.hidden = !snap; note.hidden = !snap;
      if (snap) note.textContent = 'Lần nhập gần nhất lúc ' + viTime(snap.at) + '. Hoàn tác sẽ đưa lớp và Kho câu hỏi về như trước lần đó.';
    });
  }

  /* Thẻ ở Cài đặt & dữ liệu, thay cho hai nút sao lưu JSON một lớp kiểu cũ. */
  function mountSettings() {
    var grid = doc.querySelector('#settings .grid'); if (!grid || doc.getElementById('hmvDataCard')) return;
    ensureStyle();
    var card = doc.createElement('div'); card.id = 'hmvDataCard'; card.className = 'card';
    card.innerHTML = '<h3>⇅ Xuất / Nhập toàn bộ dữ liệu</h3><p style="color:var(--muted)">Một tệp gồm mọi lớp, danh sách học sinh và toàn bộ Kho câu hỏi. Chuyển sang máy khác, hoặc cất giữ phòng khi mất dữ liệu.</p>' +
      '<div class="toolbar"><button class="btn color" id="hmvDataExportBtn">⬇ Xuất dữ liệu</button><button class="btn soft" id="hmvDataImportBtn">⬆ Nhập dữ liệu</button></div>';
    grid.insertBefore(card, grid.firstChild);
    doc.getElementById('hmvDataExportBtn').onclick = open;
    doc.getElementById('hmvDataImportBtn').onclick = function () { open(); var f = doc.getElementById('xnFile'); if (f) f.click(); };
    /* Bỏ phần sao lưu một lớp kiểu cũ (đã có trong thẻ mới; tệp cũ vẫn nhập được). */
    var old = grid.querySelector('button[onclick="exportBackup()"]');
    if (old) {
      var bar = old.closest('.toolbar'), p = bar && bar.previousElementSibling, h = p && p.previousElementSibling, hr = h && h.previousElementSibling;
      [bar, p && p.tagName === 'P' ? p : null, h && h.tagName === 'H3' && /Sao lưu/.test(h.textContent) ? h : null, hr && hr.tagName === 'HR' ? hr : null].forEach(function (x) { if (x) x.remove(); });
    }
  }
  /* Nút "⇩ Lưu dữ liệu" trên thanh trên cùng trước đây chỉ hiện thông báo: nay mở hộp Xuất / Nhập. */
  function mountTopbar() {
    var b = doc.querySelector('.topbar .actions button[onclick*="Dữ liệu đã được lưu"]'); if (!b || b.dataset.xn) return;
    b.dataset.xn = '1'; b.id = 'hmvDataTopBtn'; b.removeAttribute('onclick'); b.textContent = '⇅ Xuất / Nhập dữ liệu'; b.title = 'Xuất hoặc nhập toàn bộ lớp, học sinh và Kho câu hỏi';
    b.addEventListener('click', open);
  }

  /* Nút ở trang Lớp học (cạnh Xuất danh sách) và Kho câu hỏi: trên điện thoại thanh trên cùng bị ẩn. */
  function mountPages() {
    var bar = doc.querySelector('#students > .toolbar');
    if (bar && !doc.getElementById('hmvDataStudentsBtn')) {
      var b = doc.createElement('button'); b.type = 'button'; b.id = 'hmvDataStudentsBtn'; b.className = 'btn soft'; b.textContent = '⇅ Xuất / Nhập toàn bộ';
      b.title = 'Xuất hoặc nhập mọi lớp, danh sách học sinh và Kho câu hỏi'; b.onclick = open; bar.appendChild(b);
    }
    var kho = doc.querySelector('#questions .kho-title-actions');
    if (kho && !doc.getElementById('hmvDataKhoBtn')) {
      var k = doc.createElement('button'); k.type = 'button'; k.id = 'hmvDataKhoBtn'; k.className = 'btn soft kho-add'; k.textContent = '⇅ Toàn bộ dữ liệu';
      k.title = 'Xuất hoặc nhập toàn bộ Kho câu hỏi cùng mọi lớp, danh sách học sinh'; k.onclick = open;
      var io = kho.querySelector('.kho-io'); if (io && io.nextSibling) kho.insertBefore(k, io.nextSibling); else kho.appendChild(k);
    }
  }

  function install() {
    var go = function () {
      mountTopbar(); mountSettings(); mountPages();
      var s = doc.getElementById('settings'); if (s) new MutationObserver(mountSettings).observe(s, { childList: true });
      var q = doc.getElementById('questions'); if (q) new MutationObserver(mountPages).observe(q, { childList: true, subtree: true });
    };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', go); else go();
    /* Hai hàm cũ vẫn gọi được (nơi khác còn dùng): chuyển sang hộp mới. */
    win.exportBackup = open;
    win.hmvOpenDataTransfer = open;
  }

  api.open = open; api.exportAll = exportAll; api.importPicked = importPicked; api.undoLast = undoLast; api.readLocal = readLocal;
  api._pick = function (text) { picked = readFile(text, ctx()); return summarize(picked); };
  return api;
});
