/* 2.61 · Đếm số lượt dùng app (ẩn danh).
 * Mỗi trình duyệt, mỗi ngày, gửi đúng 1 dòng: ngày + mã ngẫu nhiên của trình duyệt + tên app.
 * KHÔNG gửi tên, lớp, đáp án hay bất kỳ dữ liệu học sinh nào. Lỗi mạng thì bỏ qua, không ảnh hưởng app.
 */
(function () {
  'use strict';
  var URL_ = 'https://lpoockzkplvtryahlyhf.supabase.co/rest/v1/hmv_luot_dung';
  var KEY = 'sb_publishable_tbgvKDCPT_tzZbysGbY0Mw_PZDpMb8s';
  try {
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
    var ls = window.localStorage;
    var id = ls.getItem('hmv_tk_may');
    if (!id) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('m' + Date.now().toString(36) + Math.random().toString(36).slice(2));
      ls.setItem('hmv_tk_may', id);
    }
    var d = new Date(), ngay = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (ls.getItem('hmv_tk_ngay') === ngay) return;
    setTimeout(function () {
      if (!navigator.onLine) return;
      fetch(URL_, {
        method: 'POST',
        keepalive: true,
        headers: {
          'apikey': KEY,
          'Authorization': 'Bearer ' + KEY,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=ignore-duplicates,return=minimal'
        },
        body: JSON.stringify({ ngay: ngay, ma_may: id, ung_dung: 'hoc-ma-vui' })
      }).then(function (r) { if (r.ok || r.status === 409) ls.setItem('hmv_tk_ngay', ngay); }).catch(function () {});
    }, 3000);
  } catch (e) {}
})();
