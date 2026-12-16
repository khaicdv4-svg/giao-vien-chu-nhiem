/* Đồng bộ máy tính – điện thoại bằng mã QR (05/12/2026).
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
  function setStatus(text, tone) { status = { text: text, tone: tone || '' }; var el = doc.getElementById('dbStatus'); if (el) { el.textContent = text; el.className = 'db-status ' + (tone || ''); } }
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
  function encrypt(obj) {
    var plain = te.encode(JSON.stringify(obj)), gz = typeof win.CompressionStream === 'function';
    return (gz ? pipe(plain, win.CompressionStream, 'gzip') : Promise.resolve(plain)).then(function (data) {
      var iv = win.crypto.getRandomValues(new Uint8Array(12));
      return win.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, keys.key, data).then(function (ct) { var c = new Uint8Array(ct), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); return 'v1:' + (gz ? 'z' : 'p') + ':' + b64(all); });
    });
  }
  function decrypt(text) {
    var m = /^v1:([zp]):(.+)$/.exec(String(text || '')); if (!m) return Promise.reject(Error('Dữ liệu trên máy chủ không đúng định dạng.'));
    var all = unb64(m[2]);
    return win.crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, keys.key, all.slice(12)).catch(function () { throw Error('Không mở được dữ liệu: mã ghép không khớp.'); })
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
  function card() { return doc.getElementById('dongBoCard'); }
  function renderCard() {
    var c = card(); if (!c) return;
    var on = !!(state && state.code);
    if (!cfg) {
      c.innerHTML = '<h3>🔗 Đồng bộ máy tính – điện thoại</h3><p class="db-sub">Chức năng này cần máy chủ đồng bộ. App chưa có tệp cấu hình nên đang tắt; dữ liệu vẫn chỉ lưu trên từng máy.</p>';
      return;
    }
    if (!on) {
      c.innerHTML = '<h3>🔗 Đồng bộ máy tính – điện thoại</h3>'
        + '<p class="db-sub">Quét mã QR một lần là máy tính và điện thoại dùng chung <b>kho câu hỏi, danh sách học sinh và điểm thi đua</b>. Sửa ở máy nào, máy kia tự cập nhật khi có mạng. Dữ liệu được mã hóa trên máy trước khi gửi đi; máy chủ không đọc được.</p>'
        + '<div class="db-steps"><div><b>Máy đã có dữ liệu</b> (thường là máy tính)<button class="btn color" data-db="create">＋ Tạo mã ghép</button></div>'
        + '<div><b>Máy cần nhận dữ liệu</b> (thường là điện thoại)<button class="btn soft" data-db="scan">📷 Quét mã QR</button><label class="db-code">Hoặc gõ mã ghép<input class="input" id="dbCodeInput" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-X" autocomplete="off" autocapitalize="characters"></label><button class="btn soft" data-db="join">Ghép bằng mã</button></div></div>'
        + '<p id="dbStatus" class="db-status ' + esc(status.tone) + '">' + esc(status.text) + '</p>';
      return;
    }
    c.innerHTML = '<h3>🔗 Đồng bộ máy tính – điện thoại <span class="db-on">Đang bật</span></h3>'
      + '<p class="db-sub">Máy này đang dùng chung kho với các máy đã ghép. Muốn thêm máy, bấm <b>Hiện mã QR</b> rồi dùng máy kia quét.</p>'
      + '<p id="dbStatus" class="db-status ' + esc(status.tone) + '">' + esc(status.text || (state.last ? 'Đã đồng bộ lúc ' + timeText(state.last) : 'Chưa đồng bộ lần nào.')) + '</p>'
      + '<div class="db-actions"><button class="btn color" data-db="now">⟳ Đồng bộ ngay</button><button class="btn soft" data-db="show">▣ Hiện mã QR</button><button class="btn soft db-stop" data-db="stop">Ngừng đồng bộ trên máy này</button></div>'
      + '<div id="dbQrBox"></div>';
  }
  function showQr(box) {
    var code = state.code;
    box.innerHTML = '<p class="db-sub">Đang tạo mã…</p>';
    qrSvg(linkFor(code)).then(function (svg) {
      box.innerHTML = '<div class="db-qr"><div class="db-qr-img">' + svg + '</div><div><p><b>Cách ghép máy khác:</b></p><ol><li>Mở camera điện thoại, quét mã này rồi chạm vào đường link hiện ra.</li><li>Nếu đang dùng app cài trên màn hình chính: mở app, kéo xuống cuối <b>Trang chủ</b>, bấm <b>Quét mã QR</b>.</li><li>Hoặc gõ mã ghép: <code class="db-codetext">' + esc(prettyCode(code)) + '</code></li></ol><p class="db-warn">Giữ kín mã này: ai có mã đều xem và sửa được dữ liệu. Nên chép mã cất vào nơi an toàn để dùng khi đổi máy.</p></div></div>';
    }).catch(function (e) { box.innerHTML = '<p class="db-status bad">' + esc(e.message) + '</p><p>Mã ghép: <code class="db-codetext">' + esc(prettyCode(code)) + '</code></p>'; });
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
  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-db]'); if (!b) return;
    var a = b.dataset.db;
    if (a === 'create') { b.disabled = true; setStatus('Đang tạo kho đồng bộ…', 'busy'); create().then(function () { toast('Đã tạo mã ghép. Dùng điện thoại quét mã QR.'); var box = doc.getElementById('dbQrBox'); if (box) showQr(box); }).catch(function (err) { setStatus(err.message, 'bad'); }).finally(function () { b.disabled = false; }); }
    else if (a === 'join') { var v = (doc.getElementById('dbCodeInput') || {}).value || ''; var c = codeFromText(v); if (!c) { setStatus('Mã ghép không đúng. Mã có 26 ký tự chữ và số.', 'bad'); return; } confirmJoin(c); }
    else if (a === 'scan') scan();
    else if (a === 'goto') goToCard();
    else if (a === 'now') syncOnce();
    else if (a === 'show') { var box2 = doc.getElementById('dbQrBox'); if (box2) { if (box2.innerHTML) box2.innerHTML = ''; else showQr(box2); } }
    else if (a === 'stop') { if (win.confirm('Ngừng đồng bộ trên máy này?\n\nDữ liệu đang có trên máy vẫn giữ nguyên. Các máy khác vẫn tiếp tục dùng chung kho.')) { unpair(); toast('Đã ngừng đồng bộ trên máy này.'); } }
  }
  /* 2.72: thẻ Đồng bộ nằm ở cuối Trang chủ, cạnh mã QR "Quét để trải nghiệm" (khung #hmvQrHomeRow
     do qr-experiences.js tạo). Cài đặt chỉ còn lối tắt. Không có khung đó thì đặt lại trong Cài đặt như cũ. */
  function mountCard() {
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
  function mountShortcut() {
    var c = card(), host = doc.getElementById('settings'), old = doc.getElementById('dongBoLoiTat');
    if (!c || !host || host.contains(c)) { if (old) old.remove(); return; }
    if (old) return;
    var s = doc.createElement('div'); s.id = 'dongBoLoiTat'; s.className = 'card db-card';
    s.innerHTML = '<h3>🔗 Đồng bộ máy tính – điện thoại</h3><p class="db-sub">Mã QR ghép điện thoại nay nằm ở cuối <b>Trang chủ</b>, cạnh mã “Quét để trải nghiệm”.</p><div class="db-actions"><button class="btn color" data-db="goto">Mở thẻ Đồng bộ</button></div>';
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

  api.syncOnce = syncOnce; api.pair = pair; api.create = create; api.unpair = unpair; api.state = function () { return state; };
  return api;
});
