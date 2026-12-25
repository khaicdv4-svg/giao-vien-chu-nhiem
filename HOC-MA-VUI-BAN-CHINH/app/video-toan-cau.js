/* BAN-CHINH 2.87 · Mục "Video Toán" ở menu bên trái.
 * - Công cụ nằm ở video-toan.html, mở trong khung (iframe) để kiểu chữ, màu sắc không lẫn với app. Khung chỉ tải khi bấm vào mục lần đầu.
 * - Tệp này là cầu nối: khung dùng chung API key, mô hình Gemini (hmvAiFetch), lớp đang chọn, vòng quay gọi tên của app.
 * - Họ tên học sinh trong đề được thay bằng mã trước khi gửi AI (giống Trợ lý AI); lời đọc chỉ còn tên gọi.
 */
(function (win) {
  'use strict';
  var doc = win.document, VIEW = 'videoToan', khung = null;
  function ai() { return win.hmvTroLyAI; }
  function trong() { try { return khung && khung.contentWindow && khung.contentWindow.hmvVideoToan || null; } catch (e) { return null; } }

  function lop() {
    var w = {}; try { w = win.getCurrentClassContext() || {}; } catch (e) {}
    var khoi = (String(w.currentGrade || w.gradeId || '').match(/[1-5]/) || [''])[0];
    if (!w.classId) return { ma: 'chung', ten: 'Chưa chọn lớp', khoi: khoi };
    return { ma: [w.schoolYearId || '', w.classId].join('|'), ten: typeof win.formatClassName === 'function' ? win.formatClassName(w) : 'Lớp ' + w.classId, khoi: khoi };
  }
  function tenGoi(ten) { return ten.split(/\s+/).pop(); }

  function soan(system, parts) {
    var A = ai(), map = [];
    var gui = parts.map(function (p) { return p.text ? { text: A._test.mask(p.text, map) } : p; });
    return A.generate({ tier: 'quality', system: system, contents: [{ role: 'user', parts: gui }], json: true, thinking: 'low', temperature: 0.3, maxOutputTokens: 8192, timeoutMs: 75000 }).then(function (r) {
      var o = A.parseJson(r.text);
      if (!o) throw new Error(r.truncated ? 'AI trả lời quá dài nên bị cắt. Thầy cô bấm tạo lại.' : 'AI trả lời chưa đúng mẫu. Thầy cô bấm tạo lại.');
      if (Array.isArray(o)) o = o[0];
      return traTen(o, map);
    });
  }
  /* Trả tên học sinh vào kịch bản: chỉ dùng tên gọi, vì lời đọc còn gửi tiếp cho giọng AI. */
  function traTen(v, map) {
    if (!map.length) return v;
    if (typeof v === 'string') return map.reduce(function (s, m) { return s.split(m.code).join(tenGoi(m.name)); }, v);
    if (Array.isArray(v)) return v.map(function (x) { return traTen(x, map); });
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = traTen(v[k], map); }); return o; }
    return v;
  }
  function doc_(text, voice, style) {
    return (win.hmvAiFetch || win.fetch)('./api/ai/tts', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ text: text, voice: voice, style: style }), cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return null; }); })
      .then(function (j) { if (!j || !j.ok) throw new Error(j && j.message || 'Giọng AI chưa dùng được.'); return j; });
  }

  win.hmvVideoToanCau = {
    lop: lop,
    coKhoa: function () { if (win.hmvAiWeb && win.hmvAiWeb.active) return win.hmvAiWeb.status().configured; return !!(ai() && ai().ready()); },
    soan: soan,
    doc: doc_,
    moKetNoi: function () { if (ai()) ai().open('setup'); },
    goiHocSinh: function () { win.openView('picker'); }
  };

  function capNhat() { var t = trong(); if (t) t.capNhat(); }
  function mo() {
    var host = doc.getElementById(VIEW); if (!host) return;
    if (!khung) {
      khung = doc.createElement('iframe');
      khung.id = 'videoToanKhung'; khung.title = 'Video minh họa Toán'; khung.src = './video-toan.html';
      khung.setAttribute('allow', 'fullscreen; autoplay'); khung.setAttribute('allowfullscreen', '');
      host.appendChild(khung);
    }
    capNhat();
    if (ai()) { var p = ai().refresh(); if (p && p.then) p.then(capNhat, function () {}); }
  }
  function install() {
    var main = doc.querySelector('.main'), nav = doc.querySelector('.sidebar .nav-main');
    if (!main || !nav || doc.getElementById(VIEW)) return;
    var s = doc.createElement('section'); s.id = VIEW; s.className = 'view'; main.appendChild(s);
    var b = doc.createElement('button'); b.type = 'button'; b.dataset.view = VIEW; b.setAttribute('aria-label', 'Video Toán');
    b.innerHTML = '<span aria-hidden="true">🎬</span>Video Toán';
    b.onclick = function () { win.openView(VIEW); };
    var sau = nav.querySelector('[data-view="troLyAI"]') || nav.querySelector('[data-view="questions"]');
    nav.insertBefore(b, sau ? sau.nextSibling : null);
    var cu = win.openView;
    win.openView = function (id) {
      if (id !== VIEW) { var t = trong(); if (t) t.dung(); }
      var out = cu.apply(this, arguments);
      if (id === VIEW) mo();
      return out;
    };
    Object.keys(cu).forEach(function (k) { win.openView[k] = cu[k]; });
    /* Đổi lớp ở đầu trang khi đang mở mục này. */
    doc.addEventListener('change', function (e) { if (e.target && /^workspace/.test(e.target.id || '')) win.setTimeout(capNhat, 200); });
  }
  /* Chờ Trợ lý AI gắn nút trước để đặt ngay dưới. */
  function hen() { win.setTimeout(install, 60); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', hen); else hen();
})(window);
