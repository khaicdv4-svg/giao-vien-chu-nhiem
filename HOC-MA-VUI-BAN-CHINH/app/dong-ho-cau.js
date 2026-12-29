/* BAN-CHINH 2.89 · Mục "Đồng hồ" ở menu bên trái.
 * - Công cụ nằm ở dong-ho.html, mở trong khung (iframe) để kiểu chữ, màu sắc không lẫn với app. Khung chỉ tải khi bấm vào mục lần đầu.
 * - Rời mục thì nhạc nền của đồng hồ tắt, giờ vẫn đếm, hết giờ vẫn reo. Nút nhỏ ở góc màn hình hiện giờ còn lại, bấm vào để quay về.
 */
(function (win) {
  'use strict';
  var doc = win.document, VIEW = 'dongHo', khung = null, nut = null, dangMo = false, truoc = '';
  function trong() { try { return khung && khung.contentWindow && khung.contentWindow.hmvDongHo || null; } catch (e) { return null; } }

  win.hmvDongHoCau = {
    /* Đồng hồ báo trạng thái: 'idle' | 'run' | 'pause' | 'done', chữ số đang hiện, đang reo hay không. */
    bao: function (trangThai, chu, reo) {
      var hien = !dangMo && (trangThai === 'run' || trangThai === 'pause' || reo), moi = [hien, chu, reo, trangThai].join('|');
      if (moi === truoc || !nut) return; truoc = moi;
      nut.hidden = !hien; nut.classList.toggle('reo', !!reo);
      nut.textContent = reo ? '⏰ Hết giờ rồi! Bấm để tắt chuông' : '⏰ ' + chu + (trangThai === 'pause' ? ' (tạm dừng)' : '');
    },
    /* Chiếu to: khung phủ kín màn hình, dùng được cả trên iPhone (không có chế độ toàn màn hình). */
    phongTo: function (bat) { doc.documentElement.classList.toggle('hmv-dong-ho-to', !!bat); }
  };

  function mo() {
    var host = doc.getElementById(VIEW); if (!host) return;
    if (!khung) {
      khung = doc.createElement('iframe');
      khung.id = 'dongHoKhung'; khung.title = 'Đồng hồ lớp học'; khung.src = './dong-ho.html';
      khung.setAttribute('allow', 'fullscreen; autoplay; screen-wake-lock'); khung.setAttribute('allowfullscreen', '');
      host.appendChild(khung);
    }
    var t = trong(); if (t) t.vao();
  }
  function install() {
    var main = doc.querySelector('.main'), nav = doc.querySelector('.sidebar .nav-main');
    if (!main || !nav || doc.getElementById(VIEW)) return;
    var s = doc.createElement('section'); s.id = VIEW; s.className = 'view'; main.appendChild(s);
    var b = doc.createElement('button'); b.type = 'button'; b.dataset.view = VIEW; b.setAttribute('aria-label', 'Đồng hồ');
    b.innerHTML = '<span aria-hidden="true">⏰</span>Đồng hồ';
    b.onclick = function () { win.openView(VIEW); };
    var sau = nav.querySelector('[data-view="picker"]');
    nav.insertBefore(b, sau ? sau.nextSibling : null);
    nut = doc.createElement('button'); nut.type = 'button'; nut.id = 'dongHoNut'; nut.hidden = true; nut.title = 'Về Đồng hồ';
    nut.onclick = function () { win.openView(VIEW); };
    doc.body.appendChild(nut);
    var cu = win.openView;
    win.openView = function (id) {
      var t = trong(), roi = dangMo && id !== VIEW; dangMo = id === VIEW;
      if (roi && t) t.roi();
      var out = cu.apply(this, arguments);
      if (id === VIEW) mo();
      return out;
    };
    Object.keys(cu).forEach(function (k) { win.openView[k] = cu[k]; });
  }
  function hen() { win.setTimeout(install, 60); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', hen); else hen();
})(window);
