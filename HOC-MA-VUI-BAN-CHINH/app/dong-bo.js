/* Đồng bộ máy tính – điện thoại bằng mã QR (05/12/2026). 2.85 (16/12/2026): hộp "Đồng bộ các máy" + mã ngắn 12 chữ số.
 *
 * - Một máy "Tạo mã ghép": sinh 16 byte ngẫu nhiên (mã ghép). Mã kho trên máy chủ và chìa khóa mã hóa đều tính ra
 *   từ mã ghép bằng SHA-256. Máy chủ chỉ thấy mã kho và một khối dữ liệu đã mã hóa AES-GCM; không đọc được nội dung.
 * - Máy khác quét QR (camera điện thoại mở thẳng app, hoặc nút "Quét mã" trong app) hay gõ mã ghép là dùng chung kho.
 * - Đồng bộ: Kho câu hỏi (IndexedDB questionSets, trừ bộ mẫu "mau-…"), danh sách học sinh, điểm, danh mục lớp
 *   (localStorage tk_workspace_…, tk_classmeta_…, tk_students, tk_scores, tk_questions). Ảnh học sinh không đồng bộ.
 * - Gộp theo từng mục: mục nào sửa sau thì thắng; xóa ở máy này thì máy kia cũng xóa. Lần đầu máy mới tham gia,
 *   dữ liệu trên kho được ưu tiên; mục chỉ có trên máy mới vẫn được gửi lên.
 * - 2.88: máy khác xóa bộ câu hỏi hay lớp thì máy này vẫn giữ và hỏi thầy cô (state.held). Trước mỗi lần đồng bộ
 *   xóa hoặc thay nội dung, app cất bản sao vào IndexedDB hmv-dong-bo-ban-sao (nút "Lấy lại dữ liệu cũ").
 *   Khi ghép máy, thầy cô chọn chiều: gộp cả hai, lấy từ máy kia, hoặc đưa máy này sang.
 * - Mất mạng vẫn dùng bình thường; có mạng lại thì tự gửi phần thay đổi.
 * - Cấu hình máy chủ: ./cau-hinh-dong-bo.json { "supabaseUrl": "...", "supabaseAnonKey": "sb_publishable_…" }.
 *   Không có tệp: ẩn chức năng ghép, app chạy như cũ.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) { root.HmvDongBo = api; api.install(); }
})(typeof window !== 'undefined' ? window : null, function (win) {
  'use strict';

  var STATE_KEY = 'hmv_dong_bo';
  var CONFIG_URL = './cau-hinh-dong-bo.json';
  var B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  /* 2.84: thêm hmv_mau_da_xoa (danh sách bộ mẫu thầy cô đã xóa) để máy kia cũng ẩn theo. */
  var LS_SYNC = /^(tk_workspace_|tk_classmeta_)|^(tk_students|tk_scores|tk_questions|hmv_mau_da_xoa)$/;
  var MAX_BLOB = 7500000;
  var TICK_MS = 30000;

  /* ---------- Tiện ích thuần (kiểm thử được trong Node) ---------- */
  function toB32(bytes) {
    var bits = 0, value = 0, out = '';
    for (var i = 0; i < bytes.length; i++) { value = (value << 8) | bytes[i]; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
    if (bits > 0) out += B32[(value << (5 - bits)) & 31];
    return out;
  }
  function fromB32(text) {
    var clean = String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B');
    if (clean.length !== 26) return null;
    var bits = 0, value = 0, out = [];
    for (var i = 0; i < clean.length; i++) { var v = B32.indexOf(clean[i]); if (v < 0) return null; value = (value << 5) | v; bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } }
    return out.length === 16 ? new Uint8Array(out) : null;
  }
  function prettyCode(code) { return String(code).replace(/(.{5})(?=.)/g, '$1-'); }
  function hash(str) { // cyrb53: chỉ để phát hiện thay đổi, không dùng cho bảo mật
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57; str = String(str);
    for (var i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }

  /* Gộp trạng thái máy này với kho chung.
   * local: { key: chuỗi giá trị }, tracked: { key: { h, t } } (lần đồng bộ trước),
   * remote: { key: { t, v } } với v = null là đã xóa; có thể chỉ có { t, h } khi dựng lại từ tracked (kho chưa đổi).
   * fresh = máy mới tham gia lần đầu: mục có sẵn trên máy coi như cũ (t = 0) để kho chung được ưu tiên. */
  function merge(local, tracked, remote, now, fresh) {
    var items = {}, k;
    tracked = tracked || {}; remote = remote || {};
    for (k in local) {
      var h = hash(local[k]), seen = tracked[k];
      items[k] = { h: h, v: local[k], t: !seen ? (fresh ? 0 : now) : seen.h !== h ? now : seen.t };
    }
    for (k in tracked) if (!(k in local)) items[k] = { h: null, v: null, t: tracked[k].h !== null ? now : tracked[k].t };
    var out = {}, apply = [], push = false, keys = {}, nextTracked = {};
    for (k in items) keys[k] = 1; for (k in remote) keys[k] = 1;
    for (k in keys) {
      var mine = items[k], theirs = remote[k], w;
      var th = theirs ? (theirs.h !== undefined ? theirs.h : theirs.v == null ? null : hash(theirs.v)) : undefined;
      if (!theirs) w = mine;
      else if (!mine) w = { t: theirs.t, v: theirs.v, h: th };
      else if (mine.h === th) w = { t: Math.max(mine.t, theirs.t), v: mine.v, h: mine.h };
      else if (mine.t > theirs.t) w = mine;
      else w = { t: theirs.t, v: theirs.v, h: th };
      if (w.v === undefined) throw Error('need-full');
      if (!theirs || theirs.t !== w.t || th !== w.h) push = true;
      out[k] = { t: w.t, v: w.v };
      nextTracked[k] = { h: w.h, t: w.t };
      var lh = k in local ? hash(local[k]) : null;
      if (w.h !== lh) apply.push(k);
    }
    return { doc: out, apply: apply, push: push, tracked: nextTracked };
  }
  /* ---------- 2.88: giữ dữ liệu khi đồng bộ (phần thuần) ---------- */
  var GUARD = /^(qs:|ls:tk_(workspace|classmeta)_)/;
  function parse(v) { try { return JSON.parse(v); } catch (e) { return null; } }
  function sameSet(a, b) { a = parse(a) || {}; b = parse(b) || {}; return a.name === b.name && JSON.stringify(a.questions) === JSON.stringify(b.questions); }
  /* Bản thứ hai của một bộ câu hỏi mà hai máy sửa khác nhau. Mã tính từ nội dung nên không nhân đôi khi chạy lại. */
  function copySet(key, value, note) {
    var s = parse(value); if (!s) return null;
    s.id = String(s.id).replace(/-ban-[0-9a-z]+$/, '') + '-ban-' + hash(value);
    s.name = (s.name || s.setTitle || 'Bộ câu hỏi') + ' (' + note + ')'; if (s.setTitle) s.setTitle = s.name;
    return { k: 'qs:' + s.id, v: JSON.stringify(s) };
  }
  function finish(doc, local, push) {
    var apply = [], tracked = {};
    for (var k in doc) { var h = doc[k].v == null ? null : hash(doc[k].v); tracked[k] = { h: h, t: doc[k].t }; if (h !== (k in local ? hash(local[k]) : null)) apply.push(k); }
    for (k in local) if (!(k in doc)) apply.push(k);
    return { doc: doc, apply: apply, push: push, tracked: tracked };
  }
  /* Ghép theo chiều thầy cô chọn. mode: 'both' gộp cả hai, 'pull' máy này lấy theo kho chung, 'push' kho chung lấy theo máy này.
   * joinClass(kho, máy): gộp hai bản của một lớp. */
  function mergeMode(mode, local, remote, now, note, joinClass) {
    var out = {}, k, push = false;
    function put(k, v) { out[k] = { t: remote[k] ? Math.max(now, remote[k].t + 1) : now, v: v }; push = true; }
    for (k in remote) out[k] = { t: remote[k].t, v: remote[k].v };
    if (mode === 'push') {
      for (k in local) if (!out[k] || out[k].v !== local[k]) put(k, local[k]);
      for (k in remote) if (!(k in local) && remote[k].v != null && GUARD.test(k)) put(k, null);
    } else if (mode === 'both') {
      for (k in local) {
        var r = out[k];
        if (!r || r.v == null) { put(k, local[k]); continue; }
        if (r.v === local[k]) continue;
        if (k.indexOf('qs:') === 0) { if (!sameSet(r.v, local[k])) { var c = copySet(k, local[k], note); if (c && !(out[c.k] && out[c.k].v != null)) put(c.k, c.v); } }
        else if (k.indexOf('ls:tk_workspace_') === 0 && joinClass) { var j = joinClass(r.v, local[k]); if (j && j !== r.v) put(k, j); }
      }
    }
    var m = finish(out, local, push);
    if (mode === 'pull') m.apply = m.apply.filter(function (k) { return out[k] || GUARD.test(k); });
    return m;
  }
  /* Hai máy cùng sửa một bộ kể từ lần đồng bộ trước: giữ cả hai bản. */
  function keepConflicts(m, local, tracked, remote, now) {
    Object.keys(m.doc).forEach(function (k) {
      if (k.indexOf('qs:') !== 0) return;
      var mine = local[k], theirs = remote[k] && remote[k].v, seen = tracked[k];
      if (mine == null || theirs == null || !seen || seen.h === null || hash(mine) === seen.h || hash(theirs) === seen.h || sameSet(mine, theirs)) return;
      var lose = m.doc[k].v === mine ? theirs : mine, c = copySet(k, lose, 'bản sửa ở máy khác');
      if (!c || (m.doc[c.k] && m.doc[c.k].v != null)) return;
      m.doc[c.k] = { t: now, v: c.v }; m.tracked[c.k] = { h: hash(c.v), t: now }; m.apply.push(c.k); m.push = true;
    });
    return m;
  }
  function countItems(items) {
    var r = { sets: 0, questions: 0, classes: 0, students: 0, names: [] };
    Object.keys(items).forEach(function (k) {
      var x = items[k] == null ? null : parse(items[k]); if (!x) return;
      if (k.indexOf('qs:') === 0) { r.sets++; r.questions += (x.questions || []).length; r.names.push(x.name || x.setTitle || 'Bộ câu hỏi'); }
      else if (k.indexOf('ls:tk_workspace_') === 0) { r.classes++; r.students += (x.students || []).length; r.names.push('Lớp ' + (x.classId || '')); }
    });
    return r;
  }
  function countText(r) { return r.sets + ' bộ câu hỏi (' + r.questions + ' câu) · ' + r.classes + ' lớp (' + r.students + ' học sinh)'; }
  function remoteFromTracked(tracked) { var r = {}; for (var k in tracked) r[k] = { t: tracked[k].t, h: tracked[k].h }; return r; }

  var api = { toB32: toB32, fromB32: fromB32, prettyCode: prettyCode, hash: hash, merge: merge, remoteFromTracked: remoteFromTracked, mergeMode: mergeMode, keepConflicts: keepConflicts, countItems: countItems, install: install };
  if (!win || !win.document) return api;

  /* ---------- Trình duyệt ---------- */
  var doc = win.document, cfg = null, cfgWait = null, keys = null, state = loadState(), busy = null, timer = 0, status = { text: '', tone: '' };

  function loadState() { try { return JSON.parse(win.localStorage.getItem(STATE_KEY) || 'null'); } catch (e) { return null; } }
  function saveState() { try { if (state) win.localStorage.setItem(STATE_KEY, JSON.stringify(state)); else win.localStorage.removeItem(STATE_KEY); } catch (e) { setStatus('Bộ nhớ máy đầy, chưa lưu được trạng thái đồng bộ.', 'bad'); } }
  function toast(t) { if (typeof win.showToast === 'function') win.showToast(t); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* 2.90: chế độ máy dùng chung (tai-khoan-gmail.js). Đang đổi dữ liệu dở ('vao' / 'ra') thì tuyệt đối không đồng bộ. */
  var MARK = 'hmv_dung_chung', ext = null;
  function markNow() { try { return JSON.parse(win.localStorage.getItem(MARK) || 'null'); } catch (e) { return null; } }
  function switching() { var m = markNow(); return !!m && m.step !== 'trong'; }
  function isShared() { return !!(state && state.shared); }
  function setStatus(text, tone) { status = { text: text, tone: tone || '' }; Array.prototype.forEach.call(doc.querySelectorAll('#dbStatus,[data-db-status]'), function (el) { el.textContent = text; el.className = 'db-status ' + (tone || ''); }); }
  function timeText(iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + d.toLocaleDateString('vi-VN'); }

  function decodeRole(key) { var p = String(key).split('.')[1]; if (!p) return ''; try { return String(JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))).role || ''); } catch (e) { return ''; } }
  function loadConfig() {
    if (cfgWait) return cfgWait; /* 2.90: hai nơi gọi cùng lúc thì cùng chờ một lần tải */
    if (!win.fetch) return Promise.resolve(null);
    return cfgWait = win.fetch(CONFIG_URL, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
      if (!c) return null; var url = String(c.supabaseUrl || '').trim().replace(/\/+$/, ''), key = String(c.supabaseAnonKey || '').trim();
      if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) return null;
      if (!key || /secret|service/i.test(key) || decodeRole(key) === 'service_role') return null;
      cfg = { url: url, key: key }; return cfg;
    }).catch(function () { return null; });
  }
  function rpc(name, body) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, t = ctl ? win.setTimeout(function () { ctl.abort(); }, 30000) : 0;
    return win.fetch(cfg.url + '/rest/v1/rpc/' + name, { method: 'POST', signal: ctl && ctl.signal, headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.text().then(function (txt) { var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {} if (!r.ok) throw Error((j && j.message) || ('Máy chủ báo lỗi ' + r.status)); return j; }); })
      .finally(function () { if (t) win.clearTimeout(t); });
  }

  /* Mã hóa */
  var te = new TextEncoder(), td = new TextDecoder();
  function sha(prefix, raw) { var a = te.encode(prefix), b = new Uint8Array(a.length + raw.length); b.set(a); b.set(raw, a.length); return win.crypto.subtle.digest('SHA-256', b).then(function (d) { return new Uint8Array(d); }); }
  function deriveKeys(code) {
    var raw = fromB32(code); if (!raw) return Promise.reject(Error('Mã ghép không đúng. Mã có 26 ký tự chữ và số.'));
    if (!win.crypto || !win.crypto.subtle) return Promise.reject(Error('Trình duyệt này không hỗ trợ mã hóa (cần mở app qua https).'));
    return Promise.all([sha('hmv-dong-bo-id:', raw), sha('hmv-dong-bo-key:', raw)]).then(function (r) {
      var id = Array.from(r[0].slice(0, 16), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
      return win.crypto.subtle.importKey('raw', r[1], 'AES-GCM', false, ['encrypt', 'decrypt']).then(function (k) { return { id: id, key: k }; });
    });
  }
  function b64(bytes) { var s = ''; for (var i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768)); return btoa(s); }
  function unb64(s) { var bin = atob(s), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  function pipe(bytes, Stream, mode) { return new Response(new Blob([bytes]).stream().pipeThrough(new Stream(mode))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  function encrypt(obj, useKey) {
    var plain = te.encode(JSON.stringify(obj)), gz = typeof win.CompressionStream === 'function';
    return (gz ? pipe(plain, win.CompressionStream, 'gzip') : Promise.resolve(plain)).then(function (data) {
      var iv = win.crypto.getRandomValues(new Uint8Array(12));
      return win.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, useKey || keys.key, data).then(function (ct) { var c = new Uint8Array(ct), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); return 'v1:' + (gz ? 'z' : 'p') + ':' + b64(all); });
    });
  }
  function decrypt(text, useKey) {
    var m = /^v1:([zp]):(.+)$/.exec(String(text || '')); if (!m) return Promise.reject(Error('Dữ liệu trên máy chủ không đúng định dạng.'));
    var all = unb64(m[2]);
    return win.crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, useKey || keys.key, all.slice(12)).catch(function () { throw Error('Không mở được dữ liệu: mã ghép không khớp.'); })
      .then(function (pt) { pt = new Uint8Array(pt); if (m[1] === 'p') return pt; if (typeof win.DecompressionStream !== 'function') throw Error('Trình duyệt quá cũ, chưa giải nén được dữ liệu đồng bộ.'); return pipe(pt, win.DecompressionStream, 'gzip'); })
      .then(function (b) { return JSON.parse(td.decode(b)); });
  }

  /* Đọc / ghi dữ liệu trên máy */
  function db() { var d = win.audioDB; return d && d.objectStoreNames && d.objectStoreNames.contains('questionSets') ? d : null; }
  function readLocal() {
    var out = {}, i, k;
    for (i = 0; i < win.localStorage.length; i++) { k = win.localStorage.key(i); if (LS_SYNC.test(k)) out['ls:' + k] = win.localStorage.getItem(k); }
    var d = db(); if (!d) return Promise.reject(Error('Kho câu hỏi trên máy chưa sẵn sàng.'));
    return new Promise(function (resolve, reject) {
      var r = d.transaction('questionSets').objectStore('questionSets').getAll();
      r.onsuccess = function () { (r.result || []).forEach(function (s) { if (s && s.id != null && !/^mau-/.test(String(s.id))) out['qs:' + s.id] = JSON.stringify(s); }); resolve(out); };
      r.onerror = function () { reject(r.error || Error('Không đọc được kho câu hỏi.')); };
    });
  }
  function applyLocal(docItems, list) {
    if (!list.length) return Promise.resolve({ ls: [], qs: 0 });
    var lsKeys = [], qs = [];
    list.forEach(function (k) { if (k.indexOf('ls:') === 0) lsKeys.push(k); else if (k.indexOf('qs:') === 0) qs.push(k); });
    lsKeys.forEach(function (k) { var v = docItems[k].v, name = k.slice(3); if (v == null) win.localStorage.removeItem(name); else win.localStorage.setItem(name, v); });
    if (!qs.length) return Promise.resolve({ ls: lsKeys, qs: 0 });
    return new Promise(function (resolve, reject) {
      var tx = db().transaction('questionSets', 'readwrite'), st = tx.objectStore('questionSets');
      qs.forEach(function (k) { var v = docItems[k].v, id = k.slice(3); if (v == null) { st.delete(id); if (/^\d+$/.test(id)) st.delete(Number(id)); } else st.put(JSON.parse(v)); });
      tx.oncomplete = function () { resolve({ ls: lsKeys, qs: qs.length }); };
      tx.onerror = tx.onabort = function () { reject(tx.error || Error('Không ghi được kho câu hỏi.')); };
    });
  }
  /* ---------- 2.88: bản sao trước khi đồng bộ đổi dữ liệu ---------- */
  var SNAP_DB = 'hmv-dong-bo-ban-sao', SNAP_KEEP = 15;
  function snapDb() { return new Promise(function (ok, no) { var q = win.indexedDB.open(SNAP_DB, 1); q.onupgradeneeded = function () { q.result.createObjectStore('ban', { keyPath: 'id' }); }; q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); }; }); }
  function snapRun(mode, fn) {
    return snapDb().then(function (d) { return new Promise(function (ok, no) { var tx = d.transaction('ban', mode), out = fn(tx.objectStore('ban')); tx.oncomplete = function () { d.close(); ok(out && out.result); }; tx.onerror = tx.onabort = function () { d.close(); no(tx.error || Error('lỗi lưu trữ')); }; }); });
  }
  /* Máy dùng chung: chỉ thấy bản sao tạo trong lượt đăng nhập này, không thấy của người dùng trước. */
  function snapList() { return snapRun('readonly', function (s) { return s.getAll(); }).then(function (l) { var m = markNow(); return (l || []).filter(function (x) { return !m || x.at >= m.at; }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }); }); }
  /* kind: 'xoa' (sắp xóa), 'sua' (sắp thay nội dung), 'chieu' (trước khi ghép theo chiều). Không cất được thì không đồng bộ. */
  function snapSave(kind, items) {
    if (!Object.keys(items).length) return Promise.resolve();
    var now = new Date(), snap = { id: now.getTime() + '-' + Math.random().toString(36).slice(2, 7), at: now.toISOString(), kind: kind, items: items };
    return snapRun('readwrite', function (s) { s.put(snap); }).then(snapList).then(function (l) {
      var group = function (x) { return x.kind === 'sua'; }, old = l.filter(function (x) { return group(x) === group(snap); }).slice(SNAP_KEEP);
      return old.length ? snapRun('readwrite', function (s) { old.forEach(function (x) { s.delete(x.id); }); }).catch(function () {}) : null;
    }, function () { throw Error('Máy không đủ chỗ cất bản sao nên app chưa đồng bộ, để tránh mất dữ liệu. Hãy giải phóng bộ nhớ rồi thử lại.'); });
  }
  function dropSnaps(since) { return snapRun('readonly', function (s) { return s.getAll(); }).then(function (l) { return snapRun('readwrite', function (s) { (l || []).forEach(function (x) { if (x.at >= since) s.delete(x.id); }); }); }); }
  function pick(local, list) { var o = {}; list.forEach(function (k) { if (GUARD.test(k) && local[k] != null) o[k] = local[k]; }); return o; }
  function demoNames() { try { return typeof defaultStudents !== 'undefined' ? defaultStudents : []; } catch (e) { return []; } } // eslint-disable-line no-undef
  function joinClass(base, extra) {
    var x = win.HmvXuatNhap, demo = {}, b = parse(extra); if (!x || !x.mergeWorkspace || !b || !Array.isArray(b.students)) return base;
    demoNames().forEach(function (n) { demo[n] = 1; });
    /* Máy này chỉ có 32 tên mẫu thì không trộn tên mẫu vào lớp thật; vẫn gộp câu hỏi. */
    if (b.students.every(function (s) { return s && demo[s.name]; })) b.students = [];
    var a = parse(base), r = x.mergeWorkspace(base, JSON.stringify(b), demoNames()), n = parse(r.value);
    if (!a || !n || (r.added === 0 && JSON.stringify(a.questions || []) === JSON.stringify(n.questions || []) && JSON.stringify(a.scores || []) === JSON.stringify(n.scores || []))) return base;
    return r.value;
  }
  /* Mỗi lúc chỉ một trang được đồng bộ, kể cả khi mở app ở nhiều tab. */
  function locked(fn) { return win.navigator.locks && win.navigator.locks.request ? win.navigator.locks.request('hmv-dong-bo', fn) : fn(); }
  function heldKeys() { return Object.keys(state && state.held || {}); }
  function restoreSnap(id) {
    return locked(function () {
      return snapRun('readonly', function (s) { return s.get(id); }).then(function (snap) {
        if (!snap) throw Error('Không tìm thấy bản sao này.');
        return readLocal().then(function (local) {
          var docItems = {}, n = 0;
          Object.keys(snap.items).forEach(function (k) {
            var v = snap.items[k];
            if (local[k] === v) return;
            if (local[k] == null) docItems[k] = { v: v };
            else if (k.indexOf('qs:') === 0) { if (sameSet(local[k], v)) return; var c = copySet(k, v, 'bản cũ ' + new Date(snap.at).toLocaleDateString('vi-VN')); if (!c || local[c.k] != null) return; docItems[c.k] = { v: c.v }; }
            else if (k.indexOf('ls:tk_workspace_') === 0) { var j = joinClass(local[k], v); if (j === local[k]) return; docItems[k] = { v: j }; }
            else return;
            n++;
          });
          return applyLocal(docItems, Object.keys(docItems)).then(function (res) { refreshUi(res); return n; });
        });
      });
    });
  }
  function activeWorkspaceKey() {
    try { var w = JSON.parse(win.localStorage.getItem('tk_active_workspace') || 'null'); if (w && w.userId) return 'tk_workspace_' + encodeURIComponent(w.userId) + '_' + encodeURIComponent(w.schoolYearId) + '_' + encodeURIComponent(w.classId); } catch (e) {}
    return '';
  }
  function refreshUi(res) {
    var touched = res.ls.map(function (k) { return k.slice(3); }), wk = activeWorkspaceKey();
    try {
      /* Biến students/scoreData/questionData là biến toàn cục của index.html. */
      /* 2.73: app tự đọc lại lớp đang chọn (kể cả khi dữ liệu lớp nằm dưới mã tài khoản khác). */
      if (typeof win.hmvReloadWorkspace === 'function' && touched.some(function (k) { return k.indexOf('tk_workspace_') === 0; })) {
        win.hmvReloadWorkspace();
      } else if (wk && touched.indexOf(wk) >= 0) {
        var x = JSON.parse(win.localStorage.getItem(wk) || 'null');
        if (x && Array.isArray(x.students)) { students = x.students; scoreData = x.scores || scoreData; questionData = x.questions || questionData; } // eslint-disable-line no-undef
      } else if (!wk && touched.indexOf('tk_students') >= 0) {
        var s = JSON.parse(win.localStorage.getItem('tk_students') || 'null'); if (Array.isArray(s)) students = s; // eslint-disable-line no-undef
      }
    } catch (e) {}
    var playing = win.classroomGame && win.classroomGame.started;
    ['renderStudents', 'renderAttendance', 'renderScores'].forEach(function (f) { try { if (typeof win[f] === 'function') win[f](); } catch (e) {} });
    if (res.qs && typeof win.questionBankLoad === 'function') { try { win.questionBankLoad(); } catch (e) {} }
    if (touched.indexOf('hmv_mau_da_xoa') >= 0 && win.hmvKho && typeof win.hmvKho.syncHidden === 'function') win.setTimeout(function () { try { win.hmvKho.syncHidden(); } catch (e) {} }, 350);
    win.setTimeout(function () {
      try { var q = doc.getElementById('questions'); if (q && q.classList.contains('active') && typeof win.renderQuestions === 'function') win.renderQuestions(); } catch (e) {}
      try { var g = doc.getElementById('games'); if (!playing && g && g.classList.contains('active') && typeof win.renderGames === 'function') win.renderGames(); } catch (e) {}
    }, 300);
  }

  /* Một vòng đồng bộ: đọc kho chung (nếu có bản mới), gộp, áp vào máy, gửi lên nếu cần. */
  function syncOnce(reason) {
    if (!state || !state.code) return Promise.resolve(false);
    if (busy) return busy;
    busy = locked(function () { return (function run(attempt, full) {
      /* Tab khác có thể vừa đồng bộ: lấy lại trạng thái mới nhất. */
      if (switching()) return Promise.resolve(false);
      var fromDisk = loadState(); if (!fromDisk || !fromDisk.code) { state = null; return Promise.resolve(false); }
      if (state && fromDisk.code !== state.code) keys = null; state = fromDisk;
      return loadConfig().then(function (c) {
        if (!c) throw Error('App chưa có cấu hình máy chủ đồng bộ.');
        if (win.navigator && win.navigator.onLine === false) throw Error('offline');
        return (keys ? Promise.resolve(keys) : deriveKeys(state.code).then(function (k) { keys = k; return k; }));
      }).then(function () {
        setStatus('Đang đồng bộ…', 'busy');
        return Promise.all([readLocal(), rpc('hmv_dong_bo_doc', { p_id: keys.id, p_rev: full ? 0 : state.rev || 0 })]);
      }).then(function (r) {
        var local = r[0], row = Array.isArray(r[1]) ? r[1][0] : null, remoteRev = row ? Number(row.rev) : 0;
        if (!row && !state.creating) throw Error(state.fresh ? 'Không tìm thấy kho đồng bộ với mã này. Kiểm tra lại mã.' : 'Kho đồng bộ không còn trên máy chủ. Hãy tạo mã ghép mới.');
        var remoteP = !row ? Promise.resolve({}) : row.du_lieu == null ? Promise.resolve(remoteFromTracked(state.tracked)) : decrypt(row.du_lieu).then(function (d) { return d && d.items || {}; });
        return remoteP.then(function (remote) {
          var now = Date.now(), held = state.held || {}, seenLocal = {}, tracked = state.tracked || {}, k;
          /* Mục máy khác đã xóa mà thầy cô chưa quyết định: coi như không có trên máy này, để không gửi ngược lên. */
          for (k in held) if (!(k in local)) delete held[k];
          for (k in local) if (!held[k]) seenLocal[k] = local[k];
          var m = keepConflicts(merge(seenLocal, tracked, remote, now, !!state.fresh), seenLocal, tracked, remote, now), added = 0;
          m.apply = m.apply.filter(function (k) {
            if (m.doc[k].v != null) { delete held[k]; return true; }
            if (local[k] == null || !GUARD.test(k)) return true;
            held[k] = 1; added++; return false;
          });
          return snapSave('sua', pick(local, m.apply.filter(function (k) { return k.indexOf('qs:') === 0 || changedBoth(k, local, tracked); }))).then(function () { return applyLocal(m.doc, m.apply); }).then(function (res) {
            state.tracked = m.tracked; state.fresh = false; state.held = held; res.held = added;
            /* Chưa gửi xong thì lần sau phải đọc lại đủ, nếu không phần chưa gửi sẽ bị bỏ quên. */
            state.rev = m.push ? 0 : remoteRev; saveState();
            if (!m.push && row) return res;
            return encrypt({ v: 1, items: m.doc, by: navigatorName(), at: new Date().toISOString() }).then(function (blob) {
              if (blob.length > MAX_BLOB) throw Error('Dữ liệu quá lớn để đồng bộ (trên 7 MB). Hãy bớt hình ảnh trong câu hỏi.');
              return rpc('hmv_dong_bo_ghi', { p_id: keys.id, p_rev: row ? remoteRev : 0, p_du_lieu: blob }).then(function (newRev) {
                newRev = Number(newRev);
                if (newRev < 0) { var e = Error('conflict'); e.conflict = true; throw e; }
                state.rev = newRev; state.creating = false; return res;
              });
            });
          });
        });
      }).then(function (res) {
        state.last = new Date().toISOString(); state.err = ''; saveState();
        setStatus('Đã đồng bộ lúc ' + timeText(state.last), 'ok');
        if (res.ls.length || res.qs) { refreshUi(res); if (reason !== 'silent') toast('Đã nhận dữ liệu mới từ máy khác.'); }
        renderCard(); renderHeldBar(); return true;
      }).catch(function (e) {
        if (e && (e.conflict || e.message === 'need-full') && attempt < 2) return run(attempt + 1, true);
        saveState();
        var msg = e && e.message === 'offline' ? 'Đang mất mạng. Dữ liệu vẫn lưu trên máy, có mạng sẽ tự đồng bộ.' : (e && e.name === 'AbortError' ? 'Máy chủ phản hồi chậm, sẽ thử lại.' : (e && e.message) || 'Chưa đồng bộ được.');
        setStatus(msg, e && e.message === 'offline' ? '' : 'bad'); return false;
      });
    })(0); }).finally(function () { busy = null; });
    return busy;
  }
  function changedBoth(k, local, tracked) { return local[k] != null && tracked[k] && tracked[k].h !== hash(local[k]); }

  /* ---------- 2.88: xem trước và ghép theo chiều ---------- */
  function readRemote(k) {
    return rpc('hmv_dong_bo_doc', { p_id: k.id, p_rev: 0 }).then(function (rows) {
      var row = Array.isArray(rows) ? rows[0] : null; if (!row) throw Error('Không tìm thấy kho đồng bộ với mã này. Kiểm tra lại mã.');
      return decrypt(row.du_lieu, k.key).then(function (d) { return { rev: Number(row.rev), items: d && d.items || {}, by: d && d.by || '', at: d && d.at || '' }; });
    });
  }
  function online() { return loadConfig().then(function (c) { if (!c) throw Error('App chưa có cấu hình máy chủ đồng bộ.'); if (win.navigator && win.navigator.onLine === false) throw Error('Máy này đang mất mạng. Hãy kết nối mạng rồi thử lại.'); }); }
  function values(items) { var o = {}; for (var k in items) if (items[k].v != null) o[k] = items[k].v; return o; }
  function preview(code) {
    return online().then(function () { return deriveKeys(code); }).then(function (k) { return Promise.all([readLocal(), readRemote(k)]); }).then(function (r) {
      return { here: countItems(r[0]), there: countItems(values(r[1].items)), by: r[1].by };
    });
  }
  function pairMode(code, mode, acct) {
    if (isShared() || switching()) return Promise.reject(Error(SHARED_MSG));
    var raw = fromB32(code); if (!raw) return Promise.reject(Error('Mã ghép không đúng. Mã có 26 ký tự chữ và số.'));
    var clean = toB32(raw);
    if (mode === 'both' && state && state.code === clean) return syncOnce('silent').then(function (ok) { if (!ok) throw Error(status.text || 'Chưa đồng bộ được.'); return true; });
    if (!acct && state && state.code === clean) acct = state.acct;
    return locked(function () { return online().then(function () { return deriveKeys(clean); }).then(function run(k, attempt) {
      attempt = attempt || 0;
      return Promise.all([readLocal(), readRemote(k)]).then(function (r) {
        var local = r[0], remote = r[1], m = mergeMode(mode, local, remote.items, Date.now(), 'bản trên ' + navigatorName(), joinClass);
        var all = pick(local, Object.keys(local));
        var send = function () { return !m.push ? remote.rev : encrypt({ v: 1, items: m.doc, by: navigatorName(), at: new Date().toISOString() }, k.key).then(function (blob) {
          if (blob.length > MAX_BLOB) throw Error('Dữ liệu quá lớn để đồng bộ (trên 7 MB). Hãy bớt hình ảnh trong câu hỏi.');
          return rpc('hmv_dong_bo_ghi', { p_id: k.id, p_rev: remote.rev, p_du_lieu: blob }).then(Number);
        }); };
        /* Cất bản sao trước, gửi lên sau, cuối cùng mới đổi dữ liệu trên máy: hỏng ở đâu cũng không mất. */
        return snapSave('chieu', all).then(function () { return send(); }).then(function (rev) {
          if (rev < 0) { if (attempt < 2) return run(k, attempt + 1); throw Error('Máy khác đang gửi dữ liệu. Chờ vài giây rồi thử lại.'); }
          return applyLocal(fill(m), m.apply).then(function (res) {
            keys = k; state = { code: clean, rev: rev, tracked: m.tracked, fresh: false, creating: false, held: {}, last: new Date().toISOString(), since: new Date().toISOString() };
            if (acct) state.acct = acct;
            saveState(); setStatus('Đã đồng bộ lúc ' + timeText(state.last), 'ok');
            pickClass(m.doc); refreshUi(res); startLoop(); renderCard(); renderHeldBar(); return true;
          });
        });
      });
    }); });
  }
  function fill(m) { var o = {}; m.apply.forEach(function (k) { o[k] = m.doc[k] || { v: null }; }); return o; }
  /* Lớp đang mở không có trong dữ liệu vừa nhận: mở một lớp có dữ liệu rồi tải lại trang. */
  function pickClass(docItems) {
    var wk = activeWorkspaceKey(); if (!wk || win.localStorage.getItem(wk) !== null) return;
    var first = Object.keys(docItems).filter(function (k) { return k.indexOf('ls:tk_workspace_') === 0 && docItems[k].v != null; }).map(function (k) { return parse(docItems[k].v); }).filter(function (x) { return x && x.classId; })[0];
    if (!first) return;
    win.localStorage.setItem('tk_active_workspace', JSON.stringify({ userId: first.userId, schoolYearId: first.schoolYearId, gradeId: first.gradeId, classId: first.classId }));
    win.setTimeout(function () { win.location.reload(); }, 1500);
  }
  function decideHeld(dropKeys) {
    return locked(function () {
      state = loadState() || state;
      return readLocal().then(function (local) {
        var drop = dropKeys.filter(function (k) { return state.held[k] && local[k] != null; }), docItems = {};
        drop.forEach(function (k) { docItems[k] = { v: null }; });
        return snapSave('xoa', pick(local, drop)).then(function () { return applyLocal(docItems, drop); }).then(function (res) {
          /* Mục giữ lại: bỏ khỏi danh sách chờ, vòng đồng bộ kế tiếp thấy là "mới" nên gửi lại sang máy kia. */
          state.held = {}; saveState(); if (drop.length) refreshUi(res);
        });
      });
    }).then(function () { renderHeldBar(); return syncOnce('silent'); });
  }
  function navigatorName() { var ua = (win.navigator && win.navigator.userAgent) || ''; return /iPhone|iPad|Android|Mobile/i.test(ua) ? 'điện thoại' : 'máy tính'; }

  function startLoop() {
    if (timer) win.clearInterval(timer);
    if (!state || !state.code) return;
    timer = win.setInterval(function () { if (!doc.hidden) syncOnce(); }, TICK_MS);
  }
  function whenReady() { return new Promise(function (resolve) { (function wait(n) { if (db() || n <= 0) resolve(); else win.setTimeout(function () { wait(n - 1); }, 250); })(80); }); }

  var SHARED_MSG = 'Máy dùng chung đang có người đăng nhập Gmail. Hãy đăng xuất trước.';
  function pair(code, creating) {
    if (isShared() || switching()) return Promise.reject(Error(SHARED_MSG));
    var raw = fromB32(code); if (!raw) return Promise.reject(Error('Mã ghép không đúng. Mã có 26 ký tự chữ và số.'));
    var clean = toB32(raw);
    keys = null;
    state = { code: clean, rev: 0, tracked: {}, fresh: !creating, creating: !!creating, last: '', since: new Date().toISOString() };
    saveState(); renderCard();
    return syncOnce('silent').then(function (ok) {
      if (!ok) { var msg = status.text; if (!creating) { state = null; saveState(); keys = null; renderCard(); } throw Error(msg || 'Chưa ghép được.'); }
      startLoop(); renderCard(); return true;
    });
  }
  function create() { var raw = win.crypto.getRandomValues(new Uint8Array(16)); return pair(toB32(raw), true); }
  function unpair() { if (timer) win.clearInterval(timer); timer = 0; state = null; keys = null; saveState(); setStatus('', ''); renderCard(); renderHeldBar(); }
  function linkFor(code) { return win.location.origin + win.location.pathname + '#ghep=' + code; }

  /* ---------- Giao diện: thẻ ở cuối Trang chủ ---------- */
  function loadScript(src, globalName) {
    if (win[globalName]) return Promise.resolve(win[globalName]);
    return new Promise(function (resolve, reject) { var s = doc.createElement('script'); s.src = src; s.onload = function () { win[globalName] ? resolve(win[globalName]) : reject(Error('Không tải được ' + src)); }; s.onerror = function () { reject(Error('Không tải được thư viện. Kiểm tra mạng rồi thử lại.')); }; doc.head.appendChild(s); });
  }
  function qrSvg(text) {
    return loadScript('./vendor/qr/qrcode.js', 'qrcode').then(function (qrcode) { var q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 3, scalable: true }); });
  }
  /* ---------- 2.85: Mã ngắn 12 chữ số (dễ gõ trên màn hình tương tác không có camera) ----------
   * Máy có dữ liệu xin một mã ngắn: app cất mã ghép 26 ký tự lên máy chủ, MÃ HÓA bằng chìa khóa tính từ mã ngắn,
   * dưới mã kho cũng tính từ mã ngắn (dùng lại đúng hai hàm hmv_dong_bo_doc/ghi, không đổi máy chủ).
   * Máy kia gõ 12 chữ số → lấy được mã ghép → ghép như cũ, rồi xóa mã ngắn (ghi đè rác). Mã ngắn hết hạn sau 30 phút. */
  var SHORT_MIN = 30;
  function makeShort() { var r = win.crypto.getRandomValues(new Uint32Array(3)), out = ''; for (var i = 0; i < 3; i++) out += String(r[i] % 10000).padStart(4, '0'); return out; }
  function cleanShort(text) { var d = String(text || '').replace(/\D/g, ''); return d.length === 12 ? d : ''; }
  function prettyShort(d) { return d.replace(/(\d{4})(\d{4})(\d{4})/, '$1 $2 $3'); }
  function shortKeys(d) {
    var raw = te.encode(d);
    return Promise.all([sha('hmv-ma-ngan-id:', raw), sha('hmv-ma-ngan-key:', raw)]).then(function (r) {
      var id = Array.from(r[0].slice(0, 16), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
      return win.crypto.subtle.importKey('raw', r[1], 'AES-GCM', false, ['encrypt', 'decrypt']).then(function (k) { return { id: id, key: k }; });
    });
  }
  function publishShort(n) {
    var d = makeShort(), het = Date.now() + SHORT_MIN * 60000;
    return loadConfig().then(function (c) {
      if (!c) throw Error('App chưa có cấu hình máy chủ đồng bộ.');
      return shortKeys(d);
    }).then(function (k) {
      return encrypt({ c: state.code, het: het }, k.key).then(function (blob) { return rpc('hmv_dong_bo_ghi', { p_id: k.id, p_rev: 0, p_du_lieu: blob }); });
    }).then(function (rev) {
      if (Number(rev) < 0) { if ((n || 0) < 3) return publishShort((n || 0) + 1); throw Error('Chưa tạo được mã, thử lại.'); }
      return { code: d, het: het };
    });
  }
  function resolveShort(d) {
    return loadConfig().then(function (c) {
      if (!c) throw Error('App chưa có cấu hình máy chủ đồng bộ.');
      if (win.navigator && win.navigator.onLine === false) throw Error('Máy này đang mất mạng. Hãy kết nối mạng rồi thử lại.');
      return shortKeys(d);
    }).then(function (k) {
      return rpc('hmv_dong_bo_doc', { p_id: k.id, p_rev: 0 }).then(function (rows) {
        var row = Array.isArray(rows) ? rows[0] : null;
        if (!row || !/^v1:[zp]:/.test(row.du_lieu || '')) throw Error('Mã không đúng hoặc đã dùng rồi. Hãy lấy mã mới trên máy kia.');
        return decrypt(row.du_lieu, k.key).catch(function () { throw Error('Mã không đúng. Kiểm tra lại 12 chữ số.'); }).then(function (o) {
          if (!o || !o.c || !fromB32(o.c)) throw Error('Mã không đúng. Kiểm tra lại 12 chữ số.');
          if (o.het && o.het < Date.now()) throw Error('Mã đã hết hạn (dùng trong ' + SHORT_MIN + ' phút). Hãy lấy mã mới trên máy kia.');
          return { code: o.c, burn: function () { return rpc('hmv_dong_bo_ghi', { p_id: k.id, p_rev: Number(row.rev), p_du_lieu: 'v1:x' }).catch(function () {}); } };
        });
      });
    });
  }

  /* ---------- Giao diện ---------- */
  function card() { return doc.getElementById('dongBoCard'); }
  var TITLE = '🔗 Đồng bộ các máy của thầy cô';
  function renderCard() {
    var c = card(); if (c) {
      var on = !!(state && state.code);
      if (!cfg) c.innerHTML = '<h3>' + TITLE + '</h3><p class="db-sub">Chức năng này cần máy chủ đồng bộ. App chưa có tệp cấu hình nên đang tắt; dữ liệu vẫn chỉ lưu trên từng máy.</p>';
      else if (!on) c.innerHTML = '<h3>' + TITLE + '</h3>'
        + '<p class="db-sub">Dùng chung <b>kho câu hỏi, danh sách học sinh, điểm và các lớp</b> giữa máy tính, màn hình tương tác, điện thoại. Làm một lần, sau đó các máy tự khớp nhau.</p>'
        + '<div class="db-big2"><button class="btn color" data-db="give">📤 Máy này đã có dữ liệu<small>Lấy mã cho máy kia</small></button>'
        + '<button class="btn soft" data-db="take">📥 Máy này cần nhận dữ liệu<small>Nhập mã từ máy kia</small></button></div>'
        + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text) + '</p>';
      else c.innerHTML = '<h3>' + TITLE + ' <span class="db-on">Đang bật</span></h3>'
        + '<p class="db-sub">Máy này đang dùng chung dữ liệu với các máy đã ghép. Muốn thêm máy, bấm <b>Lấy mã cho máy khác</b>.</p>'
        + '<p id="dbStatus" data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text || lastText()) + '</p>'
        + '<div class="db-actions"><button class="btn color" data-db="now">⟳ Đồng bộ ngay</button><button class="btn soft" data-db="give">📤 Lấy mã / mã QR cho máy khác</button><button class="btn soft" data-db="take">📥 Nhập mã từ máy khác</button><button class="btn soft db-stop" data-db="stop">Ngừng đồng bộ trên máy này</button></div>';
    }
    renderModal();
    var tb = doc.getElementById('dbTopBtn'); if (tb) tb.classList.toggle('db-top-on', !!(state && state.code));
  }
  function lastText() { return state && state.last ? 'Đã đồng bộ lúc ' + timeText(state.last) : 'Chưa đồng bộ lần nào.'; }
  function qrBlock(code) {
    var box = doc.createElement('div'); box.className = 'db-qr-img';
    qrSvg(linkFor(code)).then(function (svg) { box.innerHTML = svg; }).catch(function () { box.remove(); });
    return box;
  }
  function scan() {
    var old = doc.getElementById('dbScan'); if (old) old.remove();
    var m = doc.createElement('div'); m.id = 'dbScan'; m.className = 'db-scan';
    m.innerHTML = '<section role="dialog" aria-modal="true"><header><b>Quét mã ghép</b><button class="btn soft" data-db-close>Đóng</button></header><video playsinline muted></video><p class="db-sub">Đưa mã QR trên máy kia vào khung hình.</p></section>';
    doc.body.appendChild(m);
    var video = m.querySelector('video'), stream = null, stopped = false;
    function stop() { stopped = true; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); m.remove(); }
    m.querySelector('[data-db-close]').onclick = stop;
    if (!win.navigator.mediaDevices || !win.navigator.mediaDevices.getUserMedia) { m.querySelector('p').textContent = 'Máy này không mở được camera trong app. Hãy gõ mã ghép.'; return; }
    Promise.all([loadScript('./vendor/qr/jsQR.js', 'jsQR'), win.navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })]).then(function (r) {
      var jsQR = r[0]; stream = r[1]; if (stopped) return stop(); video.srcObject = stream; video.play();
      var canvas = doc.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
      (function frame() {
        if (stopped) return;
        if (video.readyState >= 2 && video.videoWidth) {
          var w = Math.min(640, video.videoWidth), h = Math.round(video.videoHeight * w / video.videoWidth); canvas.width = w; canvas.height = h; ctx.drawImage(video, 0, 0, w, h);
          var hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
          var code = hit && codeFromText(hit.data);
          if (code) { stop(); confirmJoin(code); return; }
        }
        win.requestAnimationFrame(frame);
      })();
    }).catch(function (e) { m.querySelector('p').textContent = (e && e.name === 'NotAllowedError') ? 'Chưa được phép dùng camera. Hãy cho phép camera hoặc gõ mã ghép.' : ((e && e.message) || 'Không mở được camera.'); });
  }
  function codeFromText(text) { var m = /#ghep=([A-Za-z2-7]{26})/.exec(String(text || '')); var c = m ? m[1] : String(text || ''); return fromB32(c) ? c : ''; }
  function confirmJoin(code) {
    if (state && state.code === toB32(fromB32(code))) { toast('Máy này đã ghép với kho này rồi.'); return; }
    openModal('take'); setStatus('Đang xem dữ liệu hai máy…', 'busy'); choose(code, null);
  }

  /* ---------- 2.88: các màn chọn chiều, chờ quyết định xóa, lấy lại dữ liệu cũ ---------- */
  var choice = null, OWN_VIEW = { choose: 1, held: 1, old: 1, acct: 1 };
  function choose(code, burn, acct) {
    if (isShared()) { setStatus(SHARED_MSG, 'bad'); toast(SHARED_MSG); return Promise.resolve(); }
    return preview(code).then(function (p) {
      setStatus('', ''); choice = { code: code, burn: burn, p: p, acct: acct };
      if (!modal()) openModal('take'); modal().hidden = false; modalView = 'choose'; renderModal(true);
    }).catch(function (e) { setStatus(e.message, 'bad'); toast(e.message); });
  }
  function chooseHtml() {
    var p = choice.p, me = navigatorName(), it = p.by && p.by !== me ? p.by : 'máy kia', here = it === 'máy kia' ? 'máy này' : me;
    var paired = !!(state && state.code && state.code === choice.code), other = !!(state && state.code && !paired);
    return '<p class="db-lead">Thầy cô muốn đồng bộ thế nào?</p>'
      + '<div class="db-two"><div><b>Máy này (' + me + ')</b>' + countText(p.here) + '</div><div><b>' + (paired ? 'Dữ liệu chung' : 'Máy kia' + (p.by ? ' (' + esc(p.by) + ')' : '')) + '</b>' + countText(p.there) + '</div></div>'
      + '<div class="db-ways"><button class="btn color" data-db="way" data-way="both">⇄ Đồng bộ tất cả, không mất gì (nên dùng)<small>Gộp câu hỏi, lớp của cả hai máy. Bộ nào hai máy khác nhau thì giữ cả hai bản.</small></button>'
      + '<button class="btn soft" data-db="way" data-way="pull">📥 Từ ' + it + ' sang ' + here + '<small>Máy này sẽ giống máy kia.</small></button>'
      + '<button class="btn soft" data-db="way" data-way="push">📤 Từ ' + here + ' sang ' + it + '<small>Máy kia sẽ giống máy này. Máy kia hỏi lại trước khi bỏ bộ câu hỏi.</small></button></div>'
      + (other ? '<p class="db-warn">Máy này đang ghép với nhóm máy khác; nhóm cũ sẽ ngừng đồng bộ trên máy này.</p>' : '')
      + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text) + '</p>'
      + '<p class="db-sub">Trước khi làm, app cất một bản sao dữ liệu của máy này. Sau đó các máy tự khớp nhau, câu mới ở máy nào cũng sang máy kia.</p>';
  }
  function runWay(way) {
    var c = choice; if (!c || c.running) return;
    var from = way === 'pull' ? c.p.there : c.p.here, to = way === 'pull' ? c.p.here : c.p.there, where = way === 'pull' ? 'máy này' : 'máy kia';
    if (way !== 'both' && (to.sets || to.classes) && !win.confirm('Dữ liệu trên ' + where + ' sẽ được thay.\n\n• ' + where.charAt(0).toUpperCase() + where.slice(1) + ' đang có: ' + countText(to) + '\n• Thay bằng: ' + countText(from) + (from.sets < to.sets ? '\n\nCHÚ Ý: bên thay có ít bộ câu hỏi hơn.' : '') + '\n\nKhông chắc thì bấm Hủy rồi chọn "Đồng bộ tất cả".')) return;
    c.running = true; setStatus('Đang đồng bộ…', 'busy');
    pairMode(c.code, way, c.acct).then(function () {
      if (c.burn) c.burn(); choice = null;
      status = { text: 'Xong! Máy này đã nhận dữ liệu và sẽ tự đồng bộ.', tone: 'ok' };
      modalView = 'on'; renderCard(); toast('Đã ghép xong. Dữ liệu sẽ tự đồng bộ.');
    }).catch(function (e) { c.running = false; setStatus(e.message, 'bad'); });
  }
  var lists = { held: [], old: [] };
  function openHeld() {
    readLocal().then(function (local) {
      lists.held = heldKeys().filter(function (k) { return local[k] != null; }).map(function (k) { var o = {}; o[k] = local[k]; return { k: k, c: countItems(o) }; });
      openModal(lists.held.length ? 'held' : '');
    }).catch(function (e) { toast(e.message); });
  }
  function heldHtml() {
    return '<p class="db-lead">Máy khác đã xóa các mục dưới đây. <b>Máy này vẫn còn giữ.</b> Thầy cô muốn làm gì?</p><div class="db-list">'
      + lists.held.map(function (x) { return '<label><input type="checkbox" data-held="' + esc(x.k) + '"><span><b>' + esc(x.c.names[0] || 'Thông tin lớp') + '</b>' + (x.c.sets ? x.c.questions + ' câu' : x.c.students + ' học sinh') + '</span></label>'; }).join('')
      + '</div><div class="db-actions"><button class="btn color" data-db="held-keep">Giữ lại tất cả</button><button class="btn soft db-stop" data-db="held-drop">Xóa các mục đã đánh dấu</button></div>'
      + '<p class="db-sub">Mục giữ lại sẽ hiện lại ở máy kia. Mục đã xóa vẫn lấy lại được trong "Lấy lại dữ liệu cũ".</p>';
  }
  function openOld() { snapList().catch(function () { return []; }).then(function (l) { lists.old = l; openModal('old'); }); }
  function oldHtml() {
    var why = { xoa: 'Trước khi xóa theo máy khác', sua: 'Trước khi nhận bản sửa từ máy khác', chieu: 'Trước khi ghép máy' };
    return '<p class="db-lead">Mỗi lần đồng bộ sắp thay hoặc xóa dữ liệu, app cất một bản sao trên máy này. Bấm <b>Lấy lại</b> để thêm dữ liệu cũ vào, không xóa gì đang có.</p>'
      + (lists.old.length ? '<div class="db-list">' + lists.old.map(function (s) { var c = countItems(s.items); return '<div><span><b>' + timeText(s.at) + '</b>' + why[s.kind] + ': ' + countText(c) + '<br>' + esc(c.names.slice(0, 4).join(', ')) + (c.names.length > 4 ? '…' : '') + '</span><button class="btn soft" data-db="old-get" data-id="' + esc(s.id) + '">Lấy lại</button></div>'; }).join('') + '</div>' : '<p class="db-sub">Máy này chưa có bản sao nào.</p>')
      + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text) + '</p>';
  }
  function renderHeldBar() {
    var b = doc.getElementById('dbHeldBar'), n = heldKeys().length;
    if (!n || (win.classroomGame && win.classroomGame.started)) { if (b) b.remove(); return; } /* không che trò chơi đang chiếu */
    if (!b) { b = doc.createElement('div'); b.id = 'dbHeldBar'; b.className = 'db-held-bar'; b.setAttribute('role', 'status'); doc.body.appendChild(b); }
    b.innerHTML = '<span>Máy khác đã xóa ' + n + ' mục. Máy này vẫn giữ.</span><button class="btn color" data-db="held">Xem và chọn</button>';
  }

  /* ---------- Hộp "Đồng bộ các máy" (2.85): mở từ nút trên thanh trên cùng, thẻ Trang chủ, Cài đặt ---------- */
  var modalView = '', give = null;
  function modal() { return doc.getElementById('dbModal'); }
  function openModal(view) {
    var m = modal();
    if (!m) {
      m = doc.createElement('div'); m.id = 'dbModal'; m.className = 'db-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Đồng bộ các máy');
      m.addEventListener('click', function (e) { if (e.target === m) closeModal(); });
      doc.body.appendChild(m);
    }
    modalView = view || (state && state.code ? 'on' : 'start');
    m.hidden = false; renderModal(true);
    if (modalView === 'give') startGive();
    if (modalView === 'take') win.setTimeout(function () { var i = doc.getElementById('dbShortInput'); if (i) i.focus(); }, 60);
  }
  function closeModal() { var m = modal(); if (m) m.hidden = true; modalView = ''; }
  function startGive() {
    if (give && give.het > Date.now() + 60000 && state && give.of === state.code) return renderModal();
    give = { loading: true }; renderModal();
    (state && state.code ? Promise.resolve() : create()).then(function () { return publishShort(); }).then(function (r) {
      give = { code: r.code, het: r.het, of: state.code }; renderModal();
    }).catch(function (e) { give = { err: (e && e.message) || 'Chưa tạo được mã.' }; renderModal(); });
  }
  function renderModal(own) {
    var m = modal(); if (!m || m.hidden || !modalView) return;
    /* Màn đang có ô đánh dấu, nút chọn: vòng đồng bộ nền không vẽ lại. */
    if (OWN_VIEW[modalView] && !own) return;
    var head = '<section class="db-box"><header><b>🔗 Đồng bộ các máy</b><button class="btn soft" data-db="close">Đóng</button></header>', body = '';
    if (!cfg) body = '<p class="db-sub">App chưa có cấu hình máy chủ đồng bộ nên chức năng đang tắt.</p>';
    else if (modalView === 'choose' && choice) body = chooseHtml();
    else if (modalView === 'acct' && ext) body = ext.view();
    else if (modalView === 'held') body = heldHtml();
    else if (modalView === 'old') body = oldHtml();
    else if (modalView === 'start') body = (ext ? ext.block() + '<p class="db-or">hoặc dùng mã, không cần đăng nhập</p>' : '') + '<p class="db-lead">Thầy cô đang đứng ở máy nào?</p>'
      + '<div class="db-big2"><button class="btn color" data-db="give">📤 Máy này đã có dữ liệu<small>Ví dụ: máy tính ở nhà. Bấm để lấy mã.</small></button>'
      + '<button class="btn soft" data-db="take">📥 Máy này cần nhận dữ liệu<small>Ví dụ: màn hình tương tác trên lớp. Bấm để nhập mã.</small></button></div>'
      + '<p class="db-sub">Làm một lần cho mỗi máy. Sau đó các máy tự khớp nhau mỗi 30 giây khi có mạng.</p>'
      + inputBlock('Đã có mã 12 chữ số từ máy kia? Gõ luôn vào đây:')
      + OLD_BTN
      + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text) + '</p>';
    else if (modalView === 'give') {
      if (!give || give.loading) body = '<p class="db-lead">Đang tạo mã…</p>';
      else if (give.err) body = '<p class="db-status bad">' + esc(give.err) + '</p><div class="db-actions"><button class="btn color" data-db="give">Thử lại</button></div>';
      else body = '<p class="db-lead">Trên máy kia, mở HỌC MÀ VUI, bấm <b>🔗 Đồng bộ các máy</b> (menu bên trái) → <b>📥 Máy này cần nhận dữ liệu</b>, rồi gõ mã:</p>'
        + '<div class="db-short" id="dbShortCode">' + esc(prettyShort(give.code)) + '</div>'
        + '<p class="db-sub db-center">Mã dùng một lần, trong ' + SHORT_MIN + ' phút (đến ' + new Date(give.het).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ').</p>'
        + '<div class="db-qr db-qr-open" id="dbQrSlot"><div><p><b>📷 Điện thoại có camera:</b> quét mã QR này rồi chạm vào đường link hiện ra.</p><p>Hoặc bấm <b>Chép đường link</b>, gửi qua Zalo cho chính mình rồi mở link trên máy kia.</p>'
        + '<div class="db-actions"><button class="btn soft" data-db="copy">📋 Chép đường link</button>' + (win.navigator && win.navigator.share ? '<button class="btn soft" data-db="share">↗ Gửi qua Zalo…</button>' : '') + '</div>'
        + '<p class="db-warn">Giữ kín đường link: ai có link đều xem và sửa được dữ liệu.</p></div></div>'
        + '<div class="db-actions db-center"><button class="btn color" data-db="close">Xong</button></div>'
        + '<p class="db-sub db-center">Đang đứng ở máy <b>cần nhận</b> dữ liệu? <button class="btn soft" data-db="take">📥 Nhập mã ở đây</button></p>';
    } else if (modalView === 'take') body = inputBlock('📥 Gõ <b>mã 12 chữ số</b> đang hiện trên máy có dữ liệu:')
      + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text) + '</p>'
      + '<p class="db-sub">Chưa có mã? Trên máy có dữ liệu, mở <b>🔗 Đồng bộ các máy</b> (menu bên trái) → <b>📤 Máy này đã có dữ liệu</b>. Dữ liệu chỉ có trên máy này vẫn được giữ và gộp vào.</p>'
      + '<details class="db-more"><summary>Có mã dài 26 ký tự hoặc muốn quét QR?</summary><label class="db-code">Mã dài hoặc đường link<input class="input" id="dbCodeInput" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-X" autocomplete="off" autocapitalize="characters"></label><div class="db-actions"><button class="btn soft" data-db="join">Ghép bằng mã dài</button><button class="btn soft" data-db="scan">📷 Quét mã QR</button></div></details>';
    else if (isShared()) body = (ext ? ext.block() : '')
      + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text || lastText()) + '</p>'
      + '<div class="db-actions"><button class="btn soft" data-db="now">⟳ Đồng bộ ngay</button><button class="btn soft" data-db="old">↶ Lấy lại dữ liệu cũ</button></div>'
      + '<p class="db-sub">Ảnh học sinh, Video Toán và khóa Gemini không đi theo Gmail. Đã thêm trên máy này thì vẫn nằm lại máy, thầy cô nhớ tự xóa.</p>';
    else body = '<p class="db-lead"><span class="db-on">Đang bật</span> Máy này đang dùng chung dữ liệu với các máy đã ghép.</p>'
      + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text || lastText()) + '</p>'
      + '<div class="db-actions"><button class="btn color" data-db="now">⟳ Đồng bộ ngay</button><button class="btn soft" data-db="direction">⇄ Chọn chiều đồng bộ</button><button class="btn soft" data-db="give">📤 Lấy mã cho máy khác</button><button class="btn soft" data-db="old">↶ Lấy lại dữ liệu cũ</button></div>'
      + inputBlock('📥 Nhận dữ liệu từ máy khác: gõ mã 12 chữ số đang hiện trên máy kia')
      + (ext ? ext.block() : '')
      + '<div class="db-actions"><button class="btn soft db-stop" data-db="stop">Ngừng đồng bộ trên máy này</button></div>';
    var keep = doc.getElementById('dbShortInput'), typed = keep ? keep.value : '';
    m.innerHTML = head + body + '</section>';
    var inp = doc.getElementById('dbShortInput');
    if (inp) {
      inp.value = typed;
      inp.addEventListener('input', function () { var d = inp.value.replace(/\D/g, '').slice(0, 12); var p = d.replace(/(\d{4})(?=\d)/g, '$1 '); if (inp.value !== p) inp.value = p; });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') joinShort(); });
    }
    var slot = doc.getElementById('dbQrSlot'); if (slot && state && state.code) slot.insertBefore(qrBlock(state.code), slot.firstChild);
  }
  var OLD_BTN = '<div class="db-actions"><button class="btn soft" data-db="old">↶ Lấy lại dữ liệu cũ</button></div>';
  function inputBlock(label) {
    return '<div class="db-take"><p class="db-lead">' + label + '</p>'
      + '<input class="input db-short-input" id="dbShortInput" inputmode="numeric" autocomplete="off" placeholder="0000 0000 0000" aria-label="Mã 12 chữ số">'
      + '<div class="db-actions db-center"><button class="btn color db-go" data-db="join-short">📥 Nhận dữ liệu</button></div></div>';
  }
  function joinShort() {
    var inp = doc.getElementById('dbShortInput'), v = inp ? inp.value : '', d = cleanShort(v);
    if (!d) { var long = codeFromText(v); if (long) return joinCode(long, null); setStatus('Mã cần đủ 12 chữ số.', 'bad'); return; }
    setStatus('Đang tìm dữ liệu…', 'busy');
    resolveShort(d).then(function (r) { return joinCode(r.code, r.burn); }).catch(function (e) { setStatus(e.message, 'bad'); });
  }
  function joinCode(code, burn) {
    if (state && state.code === toB32(fromB32(code))) { setStatus('Máy này đã dùng chung dữ liệu với máy kia rồi.', 'ok'); if (burn) burn(); return Promise.resolve(); }
    setStatus('Đang xem dữ liệu hai máy…', 'busy');
    return choose(code, burn);
  }
  function copyLink() {
    var link = state && state.code ? linkFor(state.code) : ''; if (!link) return;
    var done = function () { toast('Đã chép đường link. Dán vào Zalo gửi cho chính mình.'); };
    if (win.navigator.clipboard && win.navigator.clipboard.writeText) win.navigator.clipboard.writeText(link).then(done, function () { win.prompt('Chép đường link này:', link); });
    else win.prompt('Chép đường link này:', link);
  }

  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-db]'); if (!b) return;
    var a = b.dataset.db;
    if (a.indexOf('tk-') === 0) { if (ext) ext.click(a); return; }
    if (isShared() && /^(give|take|create|join|join-short|scan|direction|stop)$/.test(a)) { openModal('on'); setStatus(SHARED_MSG, 'bad'); return; }
    if (a === 'open') openModal();
    else if (a === 'give') openModal('give');
    else if (a === 'take') { setStatus('', ''); openModal('take'); }
    else if (a === 'close') closeModal();
    else if (a === 'join-short') joinShort();
    else if (a === 'copy') copyLink();
    else if (a === 'share') { try { win.navigator.share({ title: 'Đồng bộ HỌC MÀ VUI', url: linkFor(state.code) }).catch(function () {}); } catch (err) { copyLink(); } }
    else if (a === 'create') { b.disabled = true; setStatus('Đang tạo kho đồng bộ…', 'busy'); create().then(function () { openModal('give'); }).catch(function (err) { setStatus(err.message, 'bad'); }).finally(function () { b.disabled = false; }); }
    else if (a === 'join') { var v = (doc.getElementById('dbCodeInput') || {}).value || ''; var c = codeFromText(v); if (!c) { setStatus('Mã ghép không đúng. Mã có 26 ký tự chữ và số.', 'bad'); return; } joinCode(c, null); }
    else if (a === 'scan') { closeModal(); scan(); }
    else if (a === 'goto') goToCard();
    else if (a === 'now') { setStatus('Đang đồng bộ…', 'busy'); syncOnce(); }
    else if (a === 'direction') { setStatus('Đang xem dữ liệu hai máy…', 'busy'); choose(state.code, null); }
    else if (a === 'way') runWay(b.dataset.way);
    else if (a === 'held') openHeld();
    else if (a === 'held-keep') { closeModal(); decideHeld([]).then(function () { toast('Đã giữ lại. Dữ liệu sẽ hiện lại ở máy kia.'); }).catch(function (e) { toast(e.message); }); }
    else if (a === 'held-drop') {
      var marked = Array.prototype.map.call(doc.querySelectorAll('#dbModal [data-held]:checked'), function (x) { return x.dataset.held; });
      if (!marked.length) { toast('Đánh dấu mục muốn xóa trước.'); return; }
      closeModal(); decideHeld(marked).then(function () { toast('Đã xóa ' + marked.length + ' mục. Mục còn lại được giữ.'); }).catch(function (e) { toast(e.message); });
    }
    else if (a === 'old') { setStatus('', ''); openOld(); }
    else if (a === 'old-get') { b.disabled = true; restoreSnap(b.dataset.id).then(function (n) { setStatus(n ? 'Đã lấy lại ' + n + ' mục.' : 'Dữ liệu trong bản sao này vẫn còn đủ trên máy.', 'ok'); if (n && state && state.code) syncOnce('silent'); }).catch(function (e) { setStatus(e.message, 'bad'); }).finally(function () { b.disabled = false; }); }
    else if (a === 'stop') { if (win.confirm('Ngừng đồng bộ trên máy này?\n\nDữ liệu đang có trên máy vẫn giữ nguyên. Các máy khác vẫn tiếp tục dùng chung kho.')) { unpair(); give = null; if (modalView) modalView = 'start'; renderCard(); toast('Đã ngừng đồng bộ trên máy này.'); } }
  }
  /* 2.72: thẻ Đồng bộ nằm ở cuối Trang chủ, cạnh mã QR "Quét để trải nghiệm" (khung #hmvQrHomeRow
     do qr-experiences.js tạo). Cài đặt chỉ còn lối tắt. Không có khung đó thì đặt lại trong Cài đặt như cũ.
     2.85: thêm mục "🔗 Đồng bộ các máy" ở nhóm nút dưới cùng của menu trái (điện thoại: mục Thêm). */
  function mountCard() {
    mountTopbar();
    var row = doc.getElementById('hmvQrHomeRow'), c = card();
    if (c && (!row || row.contains(c))) { mountShortcut(); return; }
    if (c && row) { row.appendChild(c); c.className = 'db-card db-home'; mountShortcut(); return; }
    c = doc.createElement('div'); c.id = 'dongBoCard';
    if (row) { c.className = 'db-card db-home'; row.appendChild(c); }
    else {
      var host = doc.getElementById('settings'); if (!host) return;
      c.className = 'card db-card';
      var title = host.querySelector(':scope > .page-title');
      if (title) title.insertAdjacentElement('afterend', c); else host.insertBefore(c, host.firstChild);
    }
    renderCard(); mountShortcut();
  }
  function mountTopbar() {
    if (doc.getElementById('dbTopBtn')) return;
    var tools = doc.querySelector('.sidebar .nav-tools'); if (!tools) return;
    var b = doc.createElement('button'); b.type = 'button'; b.id = 'dbTopBtn'; b.className = 'db-top'; b.setAttribute('data-view', 'dongBoCacMay');
    b.setAttribute('aria-label', 'Đồng bộ các máy'); b.title = 'Dùng chung dữ liệu giữa máy tính, màn hình tương tác và điện thoại';
    b.innerHTML = '<span aria-hidden="true">🔗</span>Đồng bộ các máy';
    tools.insertBefore(b, tools.firstChild);
    if (state && state.code) b.classList.add('db-top-on');
  }
  function mountShortcut() {
    var c = card(), host = doc.getElementById('settings'), old = doc.getElementById('dongBoLoiTat');
    if (!c || !host || host.contains(c)) { if (old) old.remove(); return; }
    if (old) return;
    var s = doc.createElement('div'); s.id = 'dongBoLoiTat'; s.className = 'card db-card';
    s.innerHTML = '<h3>' + TITLE + '</h3><p class="db-sub">Dùng chung dữ liệu giữa máy tính, màn hình tương tác và điện thoại.</p><div class="db-actions"><button class="btn color" data-db="open">Mở Đồng bộ</button></div>';
    var title = host.querySelector(':scope > .page-title');
    if (title) title.insertAdjacentElement('afterend', s); else host.insertBefore(s, host.firstChild);
  }
  function goToCard() {
    var c = card(), view = c && c.closest('.view');
    if (typeof win.openView === 'function') { try { win.openView(view && view.id ? view.id : 'settings'); } catch (e) {} }
    win.setTimeout(function () { var x = card(); if (x && x.scrollIntoView) x.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 150);
  }

  function install() {
    var go = function () {
      mountCard(); doc.addEventListener('click', onClick);
      [0, 800, 2500].forEach(function (t) { win.setTimeout(mountTopbar, t); });
      /* Mục menu mang data-view để bảng "Thêm" trên điện thoại tự liệt kê; bấm thì mở hộp, không chuyển trang. */
      doc.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.sidebar [data-view="dongBoCacMay"]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); openModal(); }, true);
      (function wrapOpen(n) { var base = win.openView; if (typeof base !== 'function') { if (n > 0) win.setTimeout(function () { wrapOpen(n - 1); }, 300); return; } if (base.__dongBo) return; var w = function (id) { if (id === 'dongBoCacMay') { openModal(); return; } return base.apply(this, arguments); }; w.__dongBo = true; for (var k in base) w[k] = base[k]; win.openView = w; })(20);
      win.addEventListener('hmv-qr-home-ready', mountCard);
      var link = codeFromText(win.location.hash);
      if (link && /#ghep=/.test(win.location.hash)) { try { win.history.replaceState(null, '', win.location.pathname + win.location.search); } catch (e) {} }
      loadConfig().then(function (c) {
        renderCard(); if (!c) return;
        whenReady().then(function () {
          if (link) win.setTimeout(function () { confirmJoin(link); }, 400);
          if (state && state.code) { renderHeldBar(); syncOnce(); startLoop(); }
        });
      });
      doc.addEventListener('visibilitychange', function () { if (!doc.hidden && state && state.code) syncOnce(); });
      /* App mở ở nhiều tab: tab khác vừa đồng bộ hay lưu lớp thì tab này đọc lại, không giữ dữ liệu cũ rồi ghi đè. */
      var touched = {}, waitTouch = 0;
      win.addEventListener('storage', function (e) {
        if (e.key === STATE_KEY) { state = loadState(); keys = null; startLoop(); renderHeldBar(); } else if (!LS_SYNC.test(e.key || '')) return;
        touched[e.key] = 1; win.clearTimeout(waitTouch);
        waitTouch = win.setTimeout(function () { var list = Object.keys(touched).filter(function (k) { return k !== STATE_KEY; }).map(function (k) { return 'ls:' + k; }), qs = touched[STATE_KEY] ? 1 : 0; touched = {}; refreshUi({ ls: list, qs: qs }); }, 300);
      });
      win.addEventListener('online', function () { if (state && state.code) syncOnce(); });
    };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', go); else go();
  }

  api.extend = function (x) { ext = x; renderCard(); };
  api.preview = preview;
  api.core = {
    MARK: MARK, STATE_KEY: STATE_KEY, LS_SYNC: LS_SYNC, esc: esc, toast: toast, setStatus: setStatus, countText: countText, locked: locked, whenReady: whenReady,
    readLocal: readLocal, readRemote: readRemote, deriveKeys: deriveKeys, dropSnaps: dropSnaps, choose: choose, openModal: openModal, openHeld: openHeld,
    online: function () { return online().then(function () { return cfg; }); },
    patchState: function (p) { if (!state) return; for (var k in p) state[k] = p[k]; saveState(); renderCard(); }
  };
  api.syncOnce = syncOnce; api.openModal = openModal; api.publishShort = publishShort; api.resolveShort = resolveShort; api.pair = pair; api.pairMode = pairMode; api.snapList = snapList; api.restoreSnap = restoreSnap; api.decideHeld = decideHeld; api.create = create; api.unpair = unpair; api.state = function () { return state; };
  return api;
});
