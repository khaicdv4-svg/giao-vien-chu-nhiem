// Kiểm thử bản 2.86: danh sách model Gemini mặc định không còn model Google đã ngừng, bản web và bản trên máy giống nhau.
// Không cần máy chủ, không gọi Google: node model-con-dung.cjs
const fs = require('fs'), path = require('path');
const DA_NGUNG = ['gemini-3.1-flash-tts-preview', 'gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-3-pro-preview', 'gemini-3.1-flash-lite-preview'];
const doc = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const lay = f => Function('return ' + doc(f).match(/DEFAULT_MODELS = (\{[^}]*\})/)[1])();
const web = lay('app/ai-tren-web.js'), may = lay('ai-server.cjs');
let loi = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) loi++; };
ok('Bản web và bản trên máy dùng cùng danh sách model', JSON.stringify(web) === JSON.stringify(may));
ok('Không còn model đã ngừng', Object.values(web).flat().every(m => !DA_NGUNG.includes(m)));
ok('Giọng đọc: Flash Lite là chính, 3.8 Flash là dự phòng', web.tts.join() === 'gemini-3.8-flash-lite-tts,gemini-3.8-flash-tts');
// Chạy tệp AI của bản web với Gemini giả: mọi model đều báo 404 thì app đã thử những model nào.
(async () => {
  const goi = [], kho = () => { const m = {}; return { getItem: k => m[k] || null, setItem: (k, v) => { m[k] = v; }, removeItem: k => { delete m[k]; } }; };
  let trangThai = 404;
  const win = { location: { hostname: 'hocmavui.example', href: 'https://hocmavui.example/' }, localStorage: kho(), sessionStorage: kho(), URL, Response, AbortController, setTimeout, clearTimeout, atob, btoa,
    fetch: async url => { goi.push(String(url).match(/models\/([^:]+):/)[1]); const than = trangThai === 200 ? { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: btoa('abcd') } }] } }] } : { error: { status: 'NOT_FOUND' } }; return { status: trangThai, text: async () => JSON.stringify(than) }; } };
  Function('window', doc('app/ai-tren-web.js'))(win);
  const gui = (duong, than) => win.hmvAiFetch('./api/ai/' + duong, { method: 'POST', body: JSON.stringify(than) }).then(r => r.json());
  await gui('key', { key: 'KHOA_GIA_DE_KIEM_THU_0000', remember: true });
  await gui('tts', { text: 'Xin chào' });
  ok('Đọc to chỉ thử các model còn dùng: ' + goi.join(', '), JSON.stringify(goi) === JSON.stringify(web.tts));
  goi.length = 0; trangThai = 200; const r = await gui('tts', { text: 'Xin chào' });
  ok('Đọc to trả về âm thanh WAV bằng model chính', r.ok && r.mime === 'audio/wav' && r.model === web.tts[0]);
  process.exit(loi ? 1 : 0);
})();
