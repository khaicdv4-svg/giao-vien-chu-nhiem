/* Danh sách trò chơi dùng chung (05/12/2026).
 *
 * Nguồn duy nhất là mảng classroomGames của Thư viện trò chơi. Trò mới chỉ cần được thêm vào mảng đó
 * (trong index.html, hoặc tự chèn như bang-con.js) là các phần khác tự nhận:
 *   - Trang chủ: số trò chơi, dòng mô tả ô "Trò chơi học tập".
 *   - Kho câu hỏi: danh sách "Chơi ngay" của mỗi bộ.
 *   - Chọn bộ câu hỏi trong màn hình trò, kết quả, luật trận đấu: tên trò.
 * Trò không lấy câu từ Kho thì khai báo bank: false trong classroomGames (hoặc nằm trong NO_BANK bên dưới).
 */
(function (win) {
  'use strict';
  var NO_BANK = { lens: 1, 'note-music': 1 };
  /* Trò đã gỡ khỏi Thư viện (vẫn còn mã cũ trong classroomGames): không hiện, không đếm. Trò tạm ẩn thì ghi hidden: true trong classroomGames. */
  var RETIRED = { lens: 1, tiles: 1 };
  var listeners = [];
  function base() { return Array.isArray(win.classroomGames) ? win.classroomGames : []; }
  function list() { return base().filter(function (g) { return g && g.type && !RETIRED[g.type] && !g.hidden; }); }
  function get(type) { return list().find(function (g) { return g.type === type; }) || null; }
  function name(type, fallback) { var g = get(type); return (g && g.title) || fallback || ''; }
  function isBank(type) { var g = get(type); return !!g && g.bank !== false && !NO_BANK[type]; }
  function bankGames() { return list().filter(function (g) { return isBank(g.type); }).map(function (g) { return { type: g.type, title: g.title, icon: g.icon || '' }; }); }
  function count() { return list().length; }
  function changed() {
    listeners.slice().forEach(function (fn) { try { fn(); } catch (e) {} });
    try { win.document.dispatchEvent(new CustomEvent('hmv-games-changed')); } catch (e) {}
    /* Thư viện đang hiện thì vẽ lại để thấy trò mới ngay. */
    try { var cg = win.classroomGame; if ((!cg || !cg.type) && !win.questionBankOpen && win.document.querySelector('#games .game-library') && typeof win.renderGames === 'function') win.renderGames(); } catch (e) {}
  }
  /* Thêm một trò (nếu chưa có). after: chèn ngay sau trò có type này. */
  function register(game, after) {
    if (!game || !game.type || !Array.isArray(win.classroomGames) || get(game.type)) return false;
    var i = after ? win.classroomGames.findIndex(function (g) { return g.type === after; }) : -1;
    if (i >= 0) win.classroomGames.splice(i + 1, 0, game); else win.classroomGames.push(game);
    changed(); return true;
  }
  win.hmvGames = { list: list, get: get, name: name, isBank: isBank, bankGames: bankGames, count: count, register: register, onChange: function (fn) { listeners.push(fn); }, changed: changed };
})(window);
