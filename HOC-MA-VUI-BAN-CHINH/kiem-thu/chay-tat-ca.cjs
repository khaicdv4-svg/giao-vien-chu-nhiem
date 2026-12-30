'use strict';
// Chạy toàn bộ kiểm thử của Học mà vui, lần lượt từng bài, rồi in bảng tổng hợp.
// Chạy: npm test   (ở thư mục gốc repo; lần đầu chạy npm install)
// Chạy cả bài cũ: npm run test:tat-ca   ·   Chỉ chạy một vài bài: npm test -- t-kho t-quiz
// Bài nào chạy quá 3 phút bị dừng và tính là lỗi (đổi bằng HMV_TEST_TIMEOUT, tính bằng giây).
// Trước khi chạy, tự bật máy chủ app (server.cjs, cổng 8780) và Gemini giả (mock-gemini.cjs, cổng 8799) cho các bài cũ cần chúng. Các bài dùng máy chủ giả, không gọi dịch vụ thật.
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const os = require('node:os');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', '..');
const TIMEOUT_MS = Number(process.env.HMV_TEST_TIMEOUT || 3 * 60) * 1000;

// npm test chạy các bài ĐANG DÙNG dưới đây: đều đạt ở bản 2.89 (29/12/2026), bài nào lỗi là chưa được gộp.
// npm run test:tat-ca chạy thêm các bài cũ (t-*.cjs khác). Nhiều bài cũ còn ghi số trò chơi, số mã QR của bản trước
// nên đang báo lỗi; sửa bài nào cho đạt thì thêm tên bài đó vào DANG_DUNG.
// nguon-file-tro-ly.cjs còn 1 mục chưa đạt (thẻ file PDF bị ẩn), có từ trước bản 2.88.
// Các tệp lib.cjs, static.cjs, mock-gemini.cjs, generate-qr.cjs, verify-demo.cjs, fake-* là đồ dùng chung, không chạy riêng.
const DANG_DUNG = [
  'ai-web-thoi-gian.cjs',
  'dong-bo-qr.cjs',
  'them-cau-hoi.cjs',
  'tro-choi-chung.cjs',
  't-cap-nhat.cjs',
  't-hai-chieu.cjs',
  't-qr-audio.cjs',
  't-qr-entry.cjs',
  // Thêm khi gộp bản 2.89 (29/12/2026)
  'abc-3-y-lop-1-3.cjs',
  'bang-con-tao-cau.cjs',
  'dong-bo-an-toan.cjs',
  'dang-nhap-gmail.cjs', // 2.90
  'dong-ho.cjs',
  'luu-danh-sach.cjs',
  'luu-lop-6-nhom.cjs',
  'model-con-dung.cjs',
  'tao-cau-nhanh-moi-tro.cjs',
  'thanh-ben-vua-man-hinh.cjs',
  'tieng-anh.cjs',
  'video-toan.cjs',
  'xoa-bo-mau.cjs',
  'xuat-nhap-bo.cjs',
  'xuat-nhap-du-lieu.cjs',
];
const BAI_RIENG = [...new Set([...DANG_DUNG.filter((f) => !f.startsWith('t-')), 'nguon-file-tro-ly.cjs'])];

const thamSo = process.argv.slice(2);
const tatCa = thamSo.includes('--tat-ca');
const chon = thamSo.filter((a) => a !== '--tat-ca');

let ds = tatCa || chon.length
  ? fs.readdirSync(DIR).filter((f) => (/^t-.*\.cjs$/.test(f) || BAI_RIENG.includes(f))).sort()
  : DANG_DUNG.slice();
if (chon.length) ds = ds.filter((f) => chon.some((c) => f.includes(c)));

if (!ds.length) {
  console.log('Không tìm thấy bài kiểm thử nào.');
  process.exit(1);
}

// Bật máy chủ phụ cho các bài cũ.
const aiDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hmv-ai-'));
const phu = [
  spawn(process.execPath, [path.join(DIR, 'mock-gemini.cjs')], { stdio: 'ignore' }),
  spawn(process.execPath, [path.join(DIR, '..', 'server.cjs')], {
    stdio: 'ignore',
    env: Object.assign({}, process.env, { HMV_GEMINI_BASE: 'http://127.0.0.1:8799', HMV_AI_DIR: aiDir }),
  }),
];
const tatPhu = () => phu.forEach((p) => { try { p.kill(); } catch (e) { /* bỏ qua */ } });
process.on('exit', tatPhu);
spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},1500)']);

const ketQua = [];
for (const f of ds) {
  const batDau = Date.now();
  process.stdout.write(`- ${f} ... `);
  const r = spawnSync(process.execPath, [path.join(DIR, f)], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: TIMEOUT_MS,
    maxBuffer: 64 * 1024 * 1024,
  });
  const giay = ((Date.now() - batDau) / 1000).toFixed(1);
  const dat = r.status === 0 && !r.error;
  ketQua.push({ f, dat, giay, r });
  console.log(dat ? `ĐẠT (${giay} giây)` : `LỖI (${giay} giây)`);
}

const loi = ketQua.filter((k) => !k.dat);
console.log(`\nKết quả: ${ketQua.length - loi.length}/${ketQua.length} bài đạt.`);
for (const k of loi) {
  const ly_do = k.r.error && k.r.error.code === 'ETIMEDOUT' ? 'chạy quá giờ' : `mã thoát ${k.r.status}`;
  const duoi = String((k.r.stderr || '') + (k.r.stdout || '')).trim().split('\n').slice(-8).join('\n');
  console.log(`\n=== ${k.f}: ${ly_do}\n${duoi}`);
}
process.exit(loi.length ? 1 : 0);
