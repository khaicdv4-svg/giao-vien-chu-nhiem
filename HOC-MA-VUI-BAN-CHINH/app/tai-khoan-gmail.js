/* 2.90 (30/12/2026): đăng nhập Gmail để đồng bộ. Dựa trên dong-bo.js (HmvDongBo.core), không thay cách ghép bằng mã / QR.
 *
 * - Tài khoản chỉ giữ MÃ GHÉP của kho (bảng hmv_tai_khoan, mỗi người đọc được dòng của mình). Đăng nhập xong app lấy mã
 *   ghép rồi chạy đồng bộ như cũ, và đăng xuất phiên Supabase ngay: không cất token trên máy.
 * - Đăng nhập Google theo PKCE: localStorage "hmv_gmail_cho" giữ mã xác minh trong lúc sang trang Google.
 * - Máy của tôi: chọn chiều ghép như 2.88.
 * - Máy dùng chung: cất nguyên dữ liệu đang có vào IndexedDB "hmv-may-dung-chung", chỉ nạp dữ liệu của người đăng nhập;
 *   đăng xuất thì gửi hết thay đổi lên, dọn dữ liệu người đó, trả lại dữ liệu cũ. Chưa gửi hết thì không dọn.
 *   localStorage "hmv_dung_chung" = { step: 'vao' | 'trong' | 'ra', email, at }. 'vao' / 'ra' là đang đổi dở: mở lại app
 *   sẽ trả lại dữ liệu cũ; trong lúc đó dong-bo.js không đồng bộ.
 */
(function (win) {
  'use strict';
  if (!win || !win.document || !win.HmvDongBo || !win.HmvDongBo.core) return;
  var D = win.HmvDongBo, C = D.core, doc = win.document, ls = win.localStorage;
  var WAIT = 'hmv_gmail_cho', MARK = C.MARK, ACTIVE = 'tk_active_workspace', OLD_HOURS = 10;
  var tk = null, session = null; /* tk: màn đang hiện { step, me, code, here, there } */
  var esc = C.esc;

  function mark() { try { return JSON.parse(ls.getItem(MARK) || 'null'); } catch (e) { return null; } }
  function setMark(step, me, at) { ls.setItem(MARK, JSON.stringify({ step: step, email: me && me.email || '', at: at })); }
  function shared() { var s = D.state(); return !!(s && s.shared); }

  /* ---------- Google qua Supabase ---------- */
  function b64url(bytes) { return btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function call(path, opt) {
    opt = opt || {}; var who = session; /* giữ phiên lúc gọi: đăng xuất xóa session ngay sau đó */
    return C.online().then(function (cfg) {
      var h = { apikey: cfg.key, 'Content-Type': 'application/json' }; if (who) h.Authorization = 'Bearer ' + who.token;
      Object.keys(opt.headers || {}).forEach(function (k) { h[k] = opt.headers[k]; });
      return win.fetch(cfg.url + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' });
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) throw Error(r.status === 404 ? 'Máy chủ chưa bật phần đăng nhập Gmail. Tạm thời dùng mã 12 chữ số.' : r.status === 401 ? 'Phiên đăng nhập đã hết hạn. Bấm đăng nhập lại.' : 'Máy chủ báo lỗi ' + r.status + '. Thử lại sau.');
        return j;
      });
    });
  }
  function login() {
    if (/Zalo|FBAN|FBAV|Instagram|; wv\)/i.test(win.navigator.userAgent)) return Promise.reject(Error('Google không cho đăng nhập trong Zalo, Facebook. Hãy mở app bằng Chrome hoặc Safari rồi đăng nhập.'));
    var raw = b64url(win.crypto.getRandomValues(new Uint8Array(32)));
    return call('/auth/v1/settings').then(function (s) {
      if (!s || !s.external || !s.external.google) throw Error('Đăng nhập Gmail chưa được bật trên máy chủ. Tạm thời dùng mã 12 chữ số.');
      return Promise.all([C.online(), win.crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))]);
    }).then(function (r) {
      ls.setItem(WAIT, JSON.stringify({ v: raw, at: Date.now() }));
      win.location.href = r[0].url + '/auth/v1/authorize?provider=google&prompt=select_account&code_challenge_method=s256&code_challenge=' + b64url(new Uint8Array(r[1])) + '&redirect_to=' + encodeURIComponent(win.location.origin + win.location.pathname);
    });
  }
  /* Vừa từ Google quay về? Trả về { code, verifier } hoặc { error }; dọn địa chỉ trang. */
  function takeReturn() {
    var wait = null; try { wait = JSON.parse(ls.getItem(WAIT) || 'null'); } catch (e) {}
    if (!wait) return null;
    var q = new URLSearchParams(win.location.search), h = new URLSearchParams(String(win.location.hash).replace(/^#/, ''));
    var code = q.get('code'), bad = q.get('error') || h.get('error');
    if (!code && !bad) return null;
    ls.removeItem(WAIT);
    ['code', 'error', 'error_code', 'error_description', 'sb'].forEach(function (k) { q.delete(k); });
    try { win.history.replaceState(null, '', win.location.pathname + (String(q) ? '?' + q : '') + (bad && h.get('error') ? '' : win.location.hash)); } catch (e) {}
    if (bad) return { error: bad === 'access_denied' ? 'Thầy cô đã hủy đăng nhập.' : 'Đăng nhập Gmail chưa thành công. Hãy thử lại.' };
    if (Date.now() - wait.at > 15 * 60000) return { error: 'Lần đăng nhập đã quá lâu. Hãy bấm đăng nhập lại.' };
    return { code: code, verifier: wait.v };
  }
  function exchange(r) {
    return call('/auth/v1/token?grant_type=pkce', { method: 'POST', body: { auth_code: r.code, code_verifier: r.verifier } }).then(function (s) {
      if (!s || !s.access_token || !s.user) throw Error('Đăng nhập Gmail chưa thành công. Hãy thử lại.');
      session = { token: s.access_token }; return { email: s.user.email || '' };
    });
  }
  function dropSession() { if (!session) return; call('/auth/v1/logout?scope=local', { method: 'POST' }).catch(function () {}); session = null; }
  function readCode() { return call('/rest/v1/hmv_tai_khoan?select=ma_kho').then(function (rows) { var c = rows && rows[0] && rows[0].ma_kho; return c && D.fromB32(c) ? c : ''; }); }
  function writeCode(code) { return call('/rest/v1/hmv_tai_khoan', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: { ma_kho: code } }).then(readCode); }

  /* ---------- Các bước sau khi đăng nhập ---------- */
  function show(next) { tk = next; C.openModal('acct'); }
  function fail(e) { C.setStatus(e && e.message || 'Có lỗi, thử lại sau.', 'bad'); if (tk) tk.running = false; }
  function afterLogin(r) {
    if (r.error) { C.openModal(); return fail(Error(r.error)); }
    C.setStatus('', ''); show({ step: 'busy' });
    return exchange(r).then(function (me) { return readCode().then(function (code) { return next(me, code); }); }).catch(function (e) { dropSession(); tk = null; C.openModal(); fail(e); });
  }
  function next(me, code) {
    var s = D.state();
    if (!code) return C.readLocal().then(function (l) { show({ step: 'first', me: me, here: D.countItems(l) }); });
    dropSession();
    if (s && s.code === code) { C.patchState({ acct: me }); tk = null; C.openModal('on'); C.setStatus('Đã đăng nhập ' + me.email + '.', 'ok'); return D.syncOnce('silent'); }
    return D.preview(code).then(function (p) { show({ step: 'where', me: me, code: code, here: p.here, there: p.there }); });
  }
  /* Lần đầu: gắn kho của máy này (có sẵn hoặc tạo mới) với Gmail. */
  function uploadHere() {
    var me = tk.me, s = D.state();
    C.setStatus('Đang đưa dữ liệu lên…', 'busy');
    return (s && s.code ? D.syncOnce('silent').then(function (ok) { if (!ok) throw Error('Chưa gửi được dữ liệu. Kiểm tra mạng rồi thử lại.'); }) : D.create()).then(function () { return writeCode(D.state().code); }).then(function (code) {
      if (!code) throw Error('Máy chủ chưa ghi nhận tài khoản. Thử lại.');
      return next(me, code);
    });
  }

  /* ---------- Máy dùng chung ---------- */
  function stashRun(mode, fn) {
    return new Promise(function (ok, no) { var q = win.indexedDB.open('hmv-may-dung-chung', 1); q.onupgradeneeded = function () { q.result.createObjectStore('cat', { keyPath: 'id' }); }; q.onerror = function () { no(q.error); }; q.onsuccess = function () { ok(q.result); }; })
      .then(function (d) { return new Promise(function (ok, no) { var tx = d.transaction('cat', mode), out = fn(tx.objectStore('cat')); tx.oncomplete = function () { d.close(); ok(out && out.result); }; tx.onerror = tx.onabort = function () { d.close(); no(tx.error || Error('lỗi lưu trữ')); }; }); });
  }
  function allSets() { return new Promise(function (ok, no) { var r = win.audioDB.transaction('questionSets').objectStore('questionSets').getAll(); r.onsuccess = function () { ok(r.result || []); }; r.onerror = function () { no(r.error); }; }); }
  function putSets(list, clear) { return new Promise(function (ok, no) { var tx = win.audioDB.transaction('questionSets', 'readwrite'), st = tx.objectStore('questionSets'); if (clear) st.clear(); list.forEach(function (s) { st.put(s); }); tx.oncomplete = ok; tx.onerror = tx.onabort = function () { no(tx.error || Error('Không ghi được kho câu hỏi.')); }; }); }
  function lsNow() { var o = {}; for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (C.LS_SYNC.test(k)) o[k] = ls.getItem(k); } return o; }
  function putLs(o) { Object.keys(lsNow()).forEach(function (k) { if (!(k in o)) ls.removeItem(k); }); Object.keys(o).forEach(function (k) { ls.setItem(k, o[k]); }); }
  function putKey(k, v) { if (v == null) ls.removeItem(k); else ls.setItem(k, v); }

  function enterShared() {
    var me = tk.me, code = tk.code, at = new Date().toISOString();
    if (!(win.navigator.locks && win.navigator.locks.request)) return Promise.reject(Error('Trình duyệt này quá cũ, chưa dùng được chế độ máy dùng chung. Hãy cập nhật Chrome.'));
    C.setStatus('Đang mở dữ liệu của thầy cô…', 'busy');
    return C.locked(function () {
      if (mark()) throw Error('Máy này đang có người đăng nhập. Tải lại trang rồi thử lại.');
      return C.online().then(function () { return C.deriveKeys(code); }).then(C.readRemote).then(function (remote) {
        return allSets().then(function (sets) {
          return stashRun('readwrite', function (s) { s.put({ id: 'truoc', at: at, ls: lsNow(), sets: sets, state: ls.getItem(C.STATE_KEY), active: ls.getItem(ACTIVE) }); });
        }).then(function () { return stashRun('readonly', function (s) { return s.get('truoc'); }); }).then(function (saved) {
          if (!saved || saved.at !== at) throw Error('Máy không đủ chỗ cất dữ liệu đang có nên app chưa đổi gì.');
          setMark('vao', me, at);
          var items = remote.items, l = {}, sets = [], cls = [];
          Object.keys(items).forEach(function (k) {
            var v = items[k].v; if (v == null) return;
            if (k.indexOf('ls:') === 0) { l[k.slice(3)] = v; if (k.indexOf('ls:tk_workspace_') === 0) { try { cls.push(JSON.parse(v)); } catch (e) {} } } else sets.push(JSON.parse(v));
          });
          var hid = []; try { hid = JSON.parse(l.hmv_mau_da_xoa || '[]'); } catch (e) {}
          /* Bộ mẫu lấy bản gốc của app, không lấy bản người khác đã sửa trên máy này. */
          (win.HMV_DEMO && win.HMV_DEMO.sets || []).forEach(function (s) { if (hid.indexOf(String(s.id)) < 0) sets.push(s); });
          cls = cls.filter(function (x) { return x && x.classId; }).sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
          return putSets(sets, true).then(function () {
            putLs(l);
            putKey(ACTIVE, cls[0] ? JSON.stringify({ userId: cls[0].userId, schoolYearId: cls[0].schoolYearId, gradeId: cls[0].gradeId, classId: cls[0].classId }) : null);
            ls.setItem(C.STATE_KEY, JSON.stringify({ code: code, rev: remote.rev, tracked: D.mergeMode('pull', {}, items, Date.now(), '').tracked, fresh: false, creating: false, held: {}, last: at, since: at, acct: me, shared: true }));
            setMark('trong', me, at);
          }).catch(function (e) { return giveBack().then(function () { throw e; }); });
        });
      });
    }).then(function () { win.location.reload(); });
  }
  /* Trả máy về như trước khi đăng nhập. Gọi trong khóa. Chạy lại nhiều lần vẫn đúng. */
  function giveBack() {
    return stashRun('readonly', function (s) { return s.get('truoc'); }).then(function (o) {
      o = o || { ls: {}, sets: (win.HMV_DEMO && win.HMV_DEMO.sets) || [], state: null, active: null };
      return putSets(o.sets, true).then(function () { putLs(o.ls); putKey(ACTIVE, o.active); putKey(C.STATE_KEY, o.state); });
    }).then(function () { ls.removeItem(MARK); return stashRun('readwrite', function (s) { s.delete('truoc'); }).catch(function () {}); });
  }
  /* Câu thầy cô soạn thêm vào bộ mẫu không đồng bộ, nên tách thành bộ riêng trước khi dọn. */
  function rescueDemo() {
    var edited = win.hmvKho && win.hmvKho.editedDemo; if (!edited) return Promise.resolve();
    return allSets().then(function (all) {
      var add = all.filter(function (s) { return /^mau-/.test(String(s.id)) && edited(s); }).map(function (s) { var c = JSON.parse(JSON.stringify(s)); c.id = 'set-tu-' + s.id + '-' + D.hash(JSON.stringify(s.questions)); c.name = (s.name || 'Bộ câu hỏi') + ' (thầy cô đã sửa)'; c.setTitle = c.name; c.updatedAt = new Date().toISOString(); return c; });
      return add.length ? putSets(add, false) : null;
    });
  }
  function allSent() {
    return C.readLocal().then(function (local) {
      var t = (D.state() || {}).tracked || {}, k;
      for (k in local) if (!t[k] || t[k].h !== D.hash(local[k])) return false;
      for (k in t) if (t[k].h !== null && !(k in local)) return false;
      return true;
    });
  }
  function leaveShared() {
    if (Object.keys(D.state().held || {}).length) { C.openHeld(); C.toast('Hãy chọn giữ hay xóa các mục này trước, rồi đăng xuất.'); return Promise.resolve(); }
    C.setStatus('Đang gửi dữ liệu lên rồi đăng xuất…', 'busy');
    return rescueDemo().then(function again(n) {
      n = typeof n === 'number' ? n : 0;
      return D.syncOnce('silent').then(function (ok) {
        if (!ok) throw Error('Chưa gửi được dữ liệu lên nên app chưa đăng xuất, để không mất phần vừa làm. Kiểm tra mạng rồi bấm lại.');
        return C.locked(function () {
          var m = mark(); if (!m || m.step !== 'trong') return true; /* tab khác đã đăng xuất */
          return allSent().then(function (sent) {
            if (!sent) return false;
            setMark('ra', { email: m.email }, m.at);
            return giveBack().then(function () { return C.dropSnaps(m.at); }).catch(function (e) { if (mark()) throw e; }).then(function () { return true; });
          });
        });
      }).then(function (done) {
        if (done) { win.location.reload(); return null; }
        if (Object.keys(D.state().held || {}).length) { C.openHeld(); return null; }
        if (n < 3) return again(n + 1); throw Error('Dữ liệu vẫn đang thay đổi. Chờ vài giây rồi bấm lại.');
      });
    });
  }

  /* ---------- Giao diện ---------- */
  var G = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-2.800-.4-4H24v7.300h12.100c-.2 1.900-1.600 4.900-4.500 6.800l6.900 5.300c4.100-3.800 6.500-9.300 6.500-15.400z"/><path fill="#34A853" d="M24 46c5.900 0 10.900-2 14.500-5.300l-6.900-5.400c-1.800 1.300-4.300 2.200-7.600 2.200-5.800 0-10.700-3.800-12.500-9.100l-7.100 5.500C8 41.100 15.400 46 24 46z"/><path fill="#FBBC05" d="M11.500 28.400c-.5-1.400-.7-2.900-.7-4.400s.3-3 .7-4.400l-7.100-5.500C2.900 17.100 2 20.400 2 24s.9 6.900 2.400 9.900z"/><path fill="#EA4335" d="M24 10.500c4.100 0 6.900 1.800 8.500 3.300l6.200-6C34.900 4.200 29.900 2 24 2 15.400 2 8 6.900 4.400 14.100l7.100 5.500c1.800-5.300 6.700-9.100 12.500-9.100z"/></svg>';
  function statusHtml() { return '<p data-db-status class="db-status"></p>'; }
  function block() {
    var s = D.state(), a = s && s.acct;
    if (a && s.shared) return '<div class="db-gmail"><p class="db-lead">👤 <b>' + esc(a.email) + '</b> đang dùng máy dùng chung này.</p><button class="btn color" data-db="tk-out">Gửi dữ liệu và đăng xuất</button></div>';
    if (a) return '<p class="db-sub">👤 Đã đăng nhập <b>' + esc(a.email) + '</b>. Máy khác đăng nhập cùng Gmail này là có dữ liệu.</p>';
    return '<div class="db-gmail"><button class="btn soft db-google" data-db="tk-in">' + G + '<span>Đăng nhập bằng Gmail</span></button><p class="db-sub">Dùng cùng một Gmail trên các máy là dữ liệu tự về, khỏi gõ mã.</p></div>';
  }
  function view() {
    if (!tk || tk.step === 'busy') return '<p class="db-lead">Đang đăng nhập…</p>' + statusHtml();
    var hi = '<p class="db-lead">👤 <b>' + esc(tk.me.email) + '</b></p>';
    if (tk.step === 'old') return hi + '<p class="db-lead">Gmail này đăng nhập trên máy từ ' + esc(new Date(tk.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })) + ' và chưa đăng xuất.</p><div class="db-ways"><button class="btn color" data-db="tk-out">Đăng xuất để người khác dùng<small>App gửi dữ liệu lên trước, rồi dọn khỏi máy này.</small></button><button class="btn soft" data-db="close">Tôi là người này, dùng tiếp</button></div>' + statusHtml();
    if (tk.step === 'first') return hi + '<p class="db-lead">Gmail này chưa có dữ liệu. Đưa dữ liệu của máy này lên?</p><p class="db-sub">Máy này đang có: <b>' + C.countText(tk.here) + '</b></p>'
      + '<div class="db-ways"><button class="btn color" data-db="tk-up">📤 Đúng, đây là dữ liệu của tôi<small>Đưa lên để dùng trên các máy khác.</small></button><button class="btn soft" data-db="tk-no">Không phải dữ liệu của tôi<small>Không đưa gì lên. Hãy đăng nhập trên máy có dữ liệu của thầy cô trước.</small></button></div>' + statusHtml();
    return hi + '<p class="db-lead">Đây là máy nào?</p><div class="db-two"><div><b>Máy này</b>' + C.countText(tk.here) + '</div><div><b>Trong Gmail</b>' + C.countText(tk.there) + '</div></div>'
      + '<div class="db-ways"><button class="btn color" data-db="tk-mine">🏠 Máy của riêng tôi<small>Nhớ đăng nhập. Bước sau chọn gộp hay thay dữ liệu.</small></button>'
      + '<button class="btn soft" data-db="tk-shared">🏫 Máy dùng chung, màn hình trên lớp<small>Chỉ hiện dữ liệu của tôi. Dữ liệu đang có trên máy được cất riêng, đăng xuất thì trả lại.</small></button></div>' + statusHtml();
  }
  function bar() {
    var b = doc.getElementById('tkBar'), s = D.state();
    if (!s || !s.shared || (win.classroomGame && win.classroomGame.started)) { if (b) b.remove(); return; }
    if (!b) { b = doc.createElement('div'); b.id = 'tkBar'; b.className = 'db-held-bar tk-bar'; doc.body.appendChild(b); }
    var html = '<span>👤 ' + esc(s.acct && s.acct.email) + '</span><button class="btn soft" data-db="tk-ask">Đăng xuất</button>'; if (b.innerHTML !== html) b.innerHTML = html;
  }
  function run(fn) { if (tk) { if (tk.running) return; tk.running = true; } Promise.resolve().then(fn).then(function () { if (tk) tk.running = false; }).catch(fail); }
  function click(a) {
    if (a === 'tk-in') { tk = null; C.setStatus('Đang mở trang đăng nhập Google…', 'busy'); run(login); }
    else if (a === 'tk-no') { dropSession(); tk = null; C.setStatus('', ''); C.openModal(); }
    else if (a === 'tk-up') run(uploadHere);
    else if (a === 'tk-mine') { C.setStatus('Đang xem dữ liệu hai máy…', 'busy'); run(function () { return C.choose(tk.code, null, tk.me); }); }
    else if (a === 'tk-shared') run(enterShared);
    else if (a === 'tk-ask') { tk = null; C.setStatus('', ''); C.openModal('on'); }
    else if (a === 'tk-out') run(leaveShared);
  }

  function boot() {
    var m = mark(), back = takeReturn();
    win.addEventListener('storage', function (e) { if (e.key !== MARK) return; var x = mark(); if (!x || x.step === 'trong') win.location.reload(); });
    win.setInterval(bar, 3000);
    C.whenReady().then(function () {
      if (m && m.step !== 'trong') return C.locked(function () { var x = mark(); return x && x.step !== 'trong' ? giveBack() : null; }).then(function () { win.location.reload(); });
      bar();
      if (back && !shared()) return C.online().then(function () { return afterLogin(back); }).catch(function (e) { C.openModal(); fail(e); });
      if (m && Date.now() - new Date(m.at).getTime() > OLD_HOURS * 3600000) return C.online().catch(function () {}).then(function () { if (shared()) show({ step: 'old', me: { email: m.email }, at: m.at }); });
      return null;
    }).catch(function (e) { C.toast(e && e.message || 'Có lỗi khi đăng nhập.'); });
  }
  D.extend({ block: block, view: view, click: click });
  D.taiKhoan = { enterShared: enterShared, leaveShared: leaveShared, giveBack: giveBack };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : null);
