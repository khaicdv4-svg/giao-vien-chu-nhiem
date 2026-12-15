/* BAN-CHINH 2.78 · Nút "💾 Lưu danh sách" ở trang Lớp học.
 *
 * - Thầy cô dán danh sách (hoặc chọn file) rồi bấm Lưu danh sách: app thêm tên, ghi vào lớp đang chọn,
 *   đọc lại từ bộ nhớ máy để chắc chắn đã lưu, rồi làm mới Vòng quay, Chia nhóm, Điểm danh và các trò chơi.
 * - Máy mới mở app lần đầu có 32 tên mẫu ("Nguyễn Minh Anh"… "Học sinh 32"). Trước đây dán danh sách thật
 *   thì tên thật bị nối sau 32 tên mẫu, trò chơi gọi lẫn tên mẫu. Nay nếu lớp đang chỉ có tên mẫu thì
 *   danh sách mới THAY tên mẫu (áp dụng cho cả nút Thêm từ nội dung dán và Chọn file).
 * - Không đổi khóa lưu trữ: vẫn ghi qua saveAll() → tk_workspace_<mã GV>_<năm học>_<lớp> như bản 2.73.
 */
(function () {
  'use strict';
  var doc = document, win = window;

  function list() { try { return Array.isArray(students) ? students : []; } catch (e) { return []; } } // eslint-disable-line no-undef
  function demoNames() { try { return Array.isArray(defaultStudents) ? defaultStudents : []; } catch (e) { return []; } } // eslint-disable-line no-undef
  function ctx() { try { return typeof win.getCurrentClassContext === 'function' ? win.getCurrentClassContext() : null; } catch (e) { return null; } }
  function classLabel() { var c = ctx(); return c ? 'Lớp ' + c.classId + ' · ' + c.schoolYearId : 'lớp đang chọn'; }
  function storeKey() { var c = ctx(); return c ? 'tk_workspace_' + encodeURIComponent(c.userId) + '_' + encodeURIComponent(c.schoolYearId) + '_' + encodeURIComponent(c.classId) : ''; }
  function toast(m) { if (typeof win.showToast === 'function') win.showToast(m); }
  function hhmm(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  /* Lớp đang chỉ có tên mẫu của app (chưa nhập danh sách thật). */
  function isDemoList() {
    var l = list(), demo = demoNames(); if (l.length < 12 || !demo.length) return false;
    var set = new Set(demo); return l.every(function (s) { return s && set.has(s.name); });
  }
  function parse(raw) { try { return typeof parseStudentNames === 'function' ? parseStudentNames(String(raw || '')) : []; } catch (e) { return []; } } // eslint-disable-line no-undef

  /* Dán hoặc chọn file khi lớp chỉ có tên mẫu → bỏ tên mẫu trước rồi mới thêm. */
  var baseImport = win.importStudentNames || (typeof importStudentNames === 'function' ? importStudentNames : null); // eslint-disable-line no-undef
  var replacedDemo = false;
  function importWrapped(raw) {
    replacedDemo = false;
    if (isDemoList() && parse(raw).length) { list().splice(0); replacedDemo = true; }
    var out = baseImport ? baseImport.apply(this, arguments) : undefined;
    if (replacedDemo) toast('Đã thay 32 tên mẫu bằng ' + list().length + ' học sinh của ' + classLabel());
    afterChange();
    return out;
  }
  if (baseImport) { try { importStudentNames = importWrapped; } catch (e) {} win.importStudentNames = importWrapped; } // eslint-disable-line no-global-assign

  /* Làm mới mọi nơi dùng danh sách. hmvReloadWorkspace đọc lại từ bộ nhớ máy nên cũng là bước kiểm tra. */
  function refreshAll() {
    if (typeof win.hmvReloadWorkspace === 'function') { try { win.hmvReloadWorkspace(); return; } catch (e) {} }
    ['renderStudents', 'renderAttendance', 'makeGroups', 'renderGames'].forEach(function (f) { try { if (typeof win[f] === 'function') win[f](); } catch (e) {} });
  }
  function savedCount() {
    var k = storeKey(); if (!k) return -1;
    try { var x = JSON.parse(localStorage.getItem(k) || 'null'); return x && Array.isArray(x.students) ? x.students.length : -1; } catch (e) { return -1; }
  }

  function setStatus(html, cls) { var s = doc.getElementById('studentSaveStatus'); if (s) { s.className = 'hmv-save-status ' + (cls || ''); s.innerHTML = html; } }
  function afterChange() { updateDemoNote(); }

  function saveList() {
    var box = doc.getElementById('studentPaste'), raw = box ? box.value : '';
    if (raw.trim()) {
      if (!parse(raw).length) { setStatus('Chưa đọc được tên nào trong ô dán. Mỗi dòng một tên nhé.', 'bad'); return false; }
      win.importStudentNames(raw); box.value = '';
    }
    var n = list().length;
    if (!n) { setStatus('Danh sách đang trống. Dán tên học sinh vào ô trên rồi bấm Lưu.', 'bad'); toast('Chưa có học sinh để lưu'); return false; }
    try { if (typeof saveAll === 'function') saveAll(); } catch (e) {} // eslint-disable-line no-undef
    var got = savedCount();
    if (got !== n) { setStatus('⚠ Chưa lưu được vào máy (bộ nhớ trình duyệt đầy hoặc đang ở chế độ ẩn danh). Thầy cô bấm "Lưu dữ liệu" để tải file sao lưu.', 'bad'); toast('Chưa lưu được, thầy cô thử lại'); return false; }
    refreshAll();
    var demo = isDemoList();
    setStatus('✓ Đã lưu <b>' + n + '</b> học sinh của <b>' + classLabel() + '</b> lúc ' + hhmm(new Date()) + '.' + (demo ? ' (Đây vẫn là tên mẫu, thầy cô dán danh sách lớp để thay.)' : ' Vòng quay, Chia nhóm, Điểm danh và các trò chơi đã dùng danh sách này.'), 'ok');
    toast('Đã lưu ' + n + ' học sinh · ' + classLabel());
    updateDemoNote();
    return true;
  }
  win.hmvSaveStudentList = saveList;

  function updateDemoNote() {
    var note = doc.getElementById('studentDemoNote'); if (!note) return;
    note.hidden = !isDemoList();
  }

  function css() {
    if (doc.getElementById('hmvSaveListCss')) return;
    var st = doc.createElement('style'); st.id = 'hmvSaveListCss';
    st.textContent = '.hmv-save-btn{background:linear-gradient(135deg,#16a34a,#22c55e)!important;color:#fff!important;font-weight:800}'
      + '.hmv-save-status{display:block;margin-top:8px;font-size:14px;line-height:1.45;color:var(--muted)}.hmv-save-status.ok{color:#15803d}.hmv-save-status.bad{color:#b91c1c}'
      + '.hmv-demo-note{margin:0 0 8px;padding:8px 10px;border-radius:10px;background:#fff7ed;color:#9a3412;font-size:14px;line-height:1.45}'
      + '@media (max-width:520px){#students .hmv-save-row #studentSaveBtn{flex:1 1 100%!important;grid-column:1/-1!important;width:100%!important;max-width:none!important}}';
    doc.head.appendChild(st);
  }

  function mount() {
    var box = doc.getElementById('studentPaste'); if (!box || doc.getElementById('studentSaveBtn')) return;
    css();
    box.placeholder = 'Nguyễn Văn An\nTrần Thị Bình\nLê Minh Châu';
    var row = box.parentNode.querySelector('.toolbar'); if (row) row.classList.add('hmv-save-row');
    var btn = doc.createElement('button'); btn.id = 'studentSaveBtn'; btn.type = 'button'; btn.className = 'btn hmv-save-btn'; btn.textContent = '💾 Lưu danh sách'; btn.onclick = saveList;
    if (row) row.insertBefore(btn, row.firstChild); else box.insertAdjacentElement('afterend', btn);
    var note = doc.createElement('p'); note.id = 'studentDemoNote'; note.className = 'hmv-demo-note'; note.hidden = true;
    note.textContent = 'Lớp đang có tên mẫu của app. Dán danh sách lớp vào ô dưới rồi bấm "💾 Lưu danh sách", tên mẫu sẽ được thay.';
    box.parentNode.insertBefore(note, box);
    var status = doc.createElement('small'); status.id = 'studentSaveStatus'; status.className = 'hmv-save-status';
    status.textContent = 'Dán hoặc chọn file xong, bấm "💾 Lưu danh sách" để giữ lại cho lớp đang chọn.';
    (row || box).insertAdjacentElement('afterend', status);
    updateDemoNote();
  }

  /* Đổi lớp, nhận đồng bộ… đều gọi renderStudents: cập nhật lời nhắc tên mẫu theo. */
  var baseRender = win.renderStudents;
  if (typeof baseRender === 'function') {
    var wrapped = function () { var out = baseRender.apply(this, arguments); try { mount(); updateDemoNote(); } catch (e) {} return out; };
    try { renderStudents = wrapped; } catch (e) {} win.renderStudents = wrapped; // eslint-disable-line no-global-assign
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mount); else mount();
})();
