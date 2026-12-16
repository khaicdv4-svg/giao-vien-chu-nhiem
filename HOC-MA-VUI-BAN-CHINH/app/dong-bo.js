/* Đồng bộ máy tính – điện thoại bằng mã QR (05/12/2026). 2.85 (16/12/2026): hộp "Đồng bộ các máy" + mã ngắn 12 chữ số.
 *
 * - Một máy "Tạo mã ghép": sinh 16 byte ngẫu nhiên (mã ghép). Mã kho trên máy chủ và chìa khóa mã hóa đều tính ra
 *   từ mã ghép bằng SHA-256. Máy chủ chỉ thấy mã kho và một khối dữ liệu đã mã hóa AES-GCM; không đọc được nội dung.
 * - Máy khác quét QR (camera điện thoại mở thẳng app, hoặc nút "Quét mã" trong app) hay gõ mã ghép là dùng chung kho.
 * - Đồng bộ: Kho câu hỏi (IndexedDB questionSets, trừ bộ mẫu "mau-…"), danh sách học sinh, điểm, danh mục lớp
 *   (localStorage tk_workspace_…, tk_classmeta_…, tk_students, tk_scores, tk_questions). Ảnh học sinh không đồng bộ.
 * - Gộp theo từng mục: mục nào sửa sau thì thắng; xóa ở máy này thì máy kia cũng xóa. Lần đầu máy mới tham gia,
 *   dữ liệu trên kho được ưu tiên; mục chỉ có trên máy mới vẫn được gửi lên.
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
  function remoteFromTracked(tracked) { var r = {}; for (var k in tracked) r[k] = { t: tracked[k].t, h: tracked[k].h }; return r; }

  var api = { toB32: toB32, fromB32: fromB32, prettyCode: prettyCode, hash: hash, merge: merge, remoteFromTracked: remoteFromTracked, install: install };
  if (!win || !win.document) return api;

  /* ---------- Trình duyệt ---------- */
  var doc = win.document, cfg = null, cfgTried = false, keys = null, state = loadState(), busy = null, timer = 0, status = { text: '', tone: '' };

  function loadState() { try { return JSON.parse(win.localStorage.getItem(STATE_KEY) || 'null'); } catch (e) { return null; } }
  function saveState() { try { if (state) win.localStorage.setItem(STATE_KEY, JSON.stringify(state)); else win.localStorage.removeItem(STATE_KEY); } catch (e) { setStatus('Bộ nhớ máy đầy, chưa lưu được trạng thái đồng bộ.', 'bad'); } }
  function toast(t) { if (typeof win.showToast === 'function') win.showToast(t); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function setStatus(text, tone) { status = { text: text, tone: tone || '' }; Array.prototype.forEach.call(doc.querySelectorAll('#dbStatus,[data-db-status]'), function (el) { el.textContent = text; el.className = 'db-status ' + (tone || ''); }); }
  function timeText(iso) { if (!iso) return ''; var d = new Date(iso); return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + d.toLocaleDateString('vi-VN'); }

  function decodeRole(key) { var p = String(key).split('.')[1]; if (!p) return ''; try { return String(JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))).role || ''); } catch (e) { return ''; } }
  function loadConfig() {
    if (cfgTried) return Promise.resolve(cfg); cfgTried = true;
    if (!win.fetch) return Promise.resolve(null);
    return win.fetch(CONFIG_URL, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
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
    busy = (function run(attempt, full) {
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
          var m = merge(local, state.tracked, remote, Date.now(), !!state.fresh);
          return applyLocal(m.doc, m.apply).then(function (res) {
            state.tracked = m.tracked; state.fresh = false; state.rev = remoteRev;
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
        renderCard(); return true;
      }).catch(function (e) {
        if (e && (e.conflict || e.message === 'need-full') && attempt < 2) return run(attempt + 1, true);
        saveState();
        var msg = e && e.message === 'offline' ? 'Đang mất mạng. Dữ liệu vẫn lưu trên máy, có mạng sẽ tự đồng bộ.' : (e && e.name === 'AbortError' ? 'Máy chủ phản hồi chậm, sẽ thử lại.' : (e && e.message) || 'Chưa đồng bộ được.');
        setStatus(msg, e && e.message === 'offline' ? '' : 'bad'); return false;
      });
    })(0).finally(function () { busy = null; });
    return busy;
  }
  function navigatorName() { var ua = (win.navigator && win.navigator.userAgent) || ''; return /iPhone|iPad|Android|Mobile/i.test(ua) ? 'điện thoại' : 'máy tính'; }

  function startLoop() {
    if (timer) win.clearInterval(timer);
    if (!state || !state.code) return;
    timer = win.setInterval(function () { if (!doc.hidden) syncOnce(); }, TICK_MS);
  }
  function whenReady() { return new Promise(function (resolve) { (function wait(n) { if (db() || n <= 0) resolve(); else win.setTimeout(function () { wait(n - 1); }, 250); })(80); }); }

  function pair(code, creating) {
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
  function unpair() { if (timer) win.clearInterval(timer); timer = 0; state = null; keys = null; saveState(); setStatus('', ''); renderCard(); }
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
        + '<div class="db-actions"><button class="btn color" data-db="now">⟳ Đồng bộ ngay</button><button class="btn soft" data-db="give">📤 Lấy mã cho máy khác</button><button class="btn soft" data-db="take">📥 Nhập mã từ máy khác</button><button class="btn soft db-stop" data-db="stop">Ngừng đồng bộ trên máy này</button></div>';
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
    var msg = 'Ghép máy này với kho đồng bộ?\n\nKho câu hỏi, danh sách học sinh và điểm sẽ được lấy từ kho chung. Những gì chỉ có trên máy này vẫn được giữ và gửi lên.' + (state && state.code ? '\n\nMáy này đang ghép với một kho khác; kho cũ sẽ ngừng đồng bộ.' : '');
    if (!win.confirm(msg)) return;
    goToCard();
    setStatus('Đang ghép…', 'busy');
    pair(code, false).then(function () { toast('Đã ghép xong. Dữ liệu sẽ tự đồng bộ.'); }).catch(function (e) { setStatus(e.message, 'bad'); toast(e.message); });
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
    m.hidden = false; renderModal();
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
  function renderModal() {
    var m = modal(); if (!m || m.hidden || !modalView) return;
    var head = '<section class="db-box"><header><b>🔗 Đồng bộ các máy</b><button class="btn soft" data-db="close">Đóng</button></header>', body = '';
    if (!cfg) body = '<p class="db-sub">App chưa có cấu hình máy chủ đồng bộ nên chức năng đang tắt.</p>';
    else if (modalView === 'start') body = '<p class="db-lead">Thầy cô đang đứng ở máy nào?</p>'
      + '<div class="db-big2"><button class="btn color" data-db="give">📤 Máy này đã có dữ liệu<small>Ví dụ: máy tính ở nhà. Bấm để lấy mã.</small></button>'
      + '<button class="btn soft" data-db="take">📥 Máy này cần nhận dữ liệu<small>Ví dụ: màn hình tương tác trên lớp. Bấm để nhập mã.</small></button></div>'
      + '<p class="db-sub">Làm một lần cho mỗi máy. Sau đó các máy tự khớp nhau mỗi 30 giây khi có mạng.</p>'
      + inputBlock('Đã có mã 12 chữ số từ máy kia? Gõ luôn vào đây:')
      + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text) + '</p>';
    else if (modalView === 'give') {
      if (!give || give.loading) body = '<p class="db-lead">Đang tạo mã…</p>';
      else if (give.err) body = '<p class="db-status bad">' + esc(give.err) + '</p><div class="db-actions"><button class="btn color" data-db="give">Thử lại</button></div>';
      else body = '<p class="db-lead">Trên máy kia, mở HỌC MÀ VUI, bấm <b>🔗 Đồng bộ các máy</b> (menu bên trái) → <b>📥 Máy này cần nhận dữ liệu</b>, rồi gõ mã:</p>'
        + '<div class="db-short" id="dbShortCode">' + esc(prettyShort(give.code)) + '</div>'
        + '<p class="db-sub db-center">Mã dùng một lần, trong ' + SHORT_MIN + ' phút (đến ' + new Date(give.het).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ').</p>'
        + '<details class="db-more"><summary>Cách khác: quét QR hoặc gửi đường link</summary><div class="db-qr" id="dbQrSlot"><div><p>Máy kia có camera thì quét mã QR này. Hoặc bấm <b>Chép đường link</b>, gửi qua Zalo cho chính mình rồi mở link trên máy kia.</p>'
        + '<div class="db-actions"><button class="btn soft" data-db="copy">📋 Chép đường link</button>' + (win.navigator && win.navigator.share ? '<button class="btn soft" data-db="share">↗ Gửi qua Zalo…</button>' : '') + '</div>'
        + '<p class="db-warn">Giữ kín đường link: ai có link đều xem và sửa được dữ liệu.</p></div></div></details>'
        + '<div class="db-actions db-center"><button class="btn color" data-db="close">Xong</button></div>'
        + '<p class="db-sub db-center">Đang đứng ở máy <b>cần nhận</b> dữ liệu? <button class="btn soft" data-db="take">📥 Nhập mã ở đây</button></p>';
    } else if (modalView === 'take') body = inputBlock('📥 Gõ <b>mã 12 chữ số</b> đang hiện trên máy có dữ liệu:')
      + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text) + '</p>'
      + '<p class="db-sub">Chưa có mã? Trên máy có dữ liệu, mở <b>🔗 Đồng bộ các máy</b> (menu bên trái) → <b>📤 Máy này đã có dữ liệu</b>. Dữ liệu chỉ có trên máy này vẫn được giữ và gộp vào.</p>'
      + '<details class="db-more"><summary>Có mã dài 26 ký tự hoặc muốn quét QR?</summary><label class="db-code">Mã dài hoặc đường link<input class="input" id="dbCodeInput" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-X" autocomplete="off" autocapitalize="characters"></label><div class="db-actions"><button class="btn soft" data-db="join">Ghép bằng mã dài</button><button class="btn soft" data-db="scan">📷 Quét mã QR</button></div></details>';
    else body = '<p class="db-lead"><span class="db-on">Đang bật</span> Máy này đang dùng chung dữ liệu với các máy đã ghép.</p>'
      + '<p data-db-status class="db-status ' + esc(status.tone) + '">' + esc(status.text || lastText()) + '</p>'
      + '<div class="db-actions"><button class="btn color" data-db="now">⟳ Đồng bộ ngay</button><button class="btn soft" data-db="give">📤 Lấy mã cho máy khác</button></div>'
      + inputBlock('📥 Nhận dữ liệu từ máy khác: gõ mã 12 chữ số đang hiện trên máy kia')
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
    setStatus('Đang nhận dữ liệu…', 'busy');
    return pair(code, false).then(function () {
      if (burn) burn();
      status = { text: 'Xong! Máy này đã nhận dữ liệu và sẽ tự đồng bộ.', tone: 'ok' };
      modalView = 'on'; renderCard(); toast('Đã ghép xong. Dữ liệu sẽ tự đồng bộ.');
    }).catch(function (e) { setStatus(e.message, 'bad'); });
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
    else if (a === 'now') syncOnce();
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
          if (state && state.code) { syncOnce(); startLoop(); }
        });
      });
      doc.addEventListener('visibilitychange', function () { if (!doc.hidden && state && state.code) syncOnce(); });
      win.addEventListener('online', function () { if (state && state.code) syncOnce(); });
    };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', go); else go();
  }

  api.syncOnce = syncOnce; api.openModal = openModal; api.publishShort = publishShort; api.resolveShort = resolveShort; api.pair = pair; api.create = create; api.unpair = unpair; api.state = function () { return state; };
  return api;
});
