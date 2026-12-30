const CACHE_NAME = 'hmv-ban-chinh-2.90-dang-nhap-gmail';
const APP_SHELL = ['./', './index.html', './sw.js', './backup.html', './backup-full.js', './backup-entry.js', './clip-batch-05c.js', './game-recovery-06.js', './demo-09.js', './question-bank-stage2.js', './uxui-stage5.js', './uxui-stage5.css', './question-quick-stage6.js', './question-quick-stage6.css', './question-quick-stage7.css', './question-bank-stage7.js', './bo-cau-hoi-mau.js', './kho-cau-hoi.js', './tro-choi-chung.js', './dong-bo.js', './tai-khoan-gmail.js', './vendor/qr/qrcode.js', './vendor/qr/jsQR.js', './quiz-camera.js', './vong-quay.js', './toan-man-hinh.js', './ban-tay-camera.js', './bong-bay.js', './binh-chon.js', './nhac-nen.js', './trang-chu.js', './gioi-thieu.js', './chon-hoc-sinh.js', './ai-tren-web.js', './cai-ung-dung.js', './mau-giao-dien.js', './dien-thoai.js', './tran-dau.js', './nhiem-vu-mau.js', './keo-co-canh.js', './cai-dat.html', './assets/qr-cai-dat.svg', './manifest.webmanifest', './assets/icons/icon-192.png', './assets/icons/icon-512.png', './assets/icons/icon-maskable-512.png', './assets/icons/apple-touch-icon.png', './assets/icons/favicon-48.png',
  './tro-ly-ai.js', './ket-qua.js', './doc-to.js', './mung-chien-thang.js', './dung-sai.js', './ban-tay-phep-thuat.js', './gio-tay-gianh-quyen.js', './che-do-giay.js', './aruco-che-do-giay.js', './rt-che-do-giay.js', './qr-che-do-giay.js', './quet-the.html', './bang-con.js', './chup-bang-con.html', './thong-ke-luot-dung.js', './ppct-hub-nguon.js', './ban-chinh.css', './assets/fonts/Pacifico-Vietnamese.woff2', './cover-clean.png', './thaykhaiedu-logo.png', './assets/audio/background.mp3', './assets/audio/spin.mp3', './assets/audio/win.mp3', './assets/audio/cheer.mp3', './assets/audio/ai-nhanh-hon.mp3', './assets/audio/nhac-boc-tham.mp3', './assets/audio/nhac-nghich-ngom.mp3', './assets/audio/mung-chien-thang.mp3', './assets/audio/tra-loi-dung.mp3', './assets/audio/tra-loi-sai.mp3'];

APP_SHELL.push('./video-toan.html', './video-toan.js', './video-toan.css', './video-toan-cau.js', './vendor/mp4/mp4-muxer.mjs', './assets/fonts/Baloo2-700-latin.woff2', './assets/fonts/Baloo2-700-vietnamese.woff2', './assets/fonts/Baloo2-800-latin.woff2', './assets/fonts/Baloo2-800-vietnamese.woff2', './assets/fonts/BeVietnamPro-Medium.woff2', './assets/fonts/BeVietnamPro-SemiBold.woff2', './assets/fonts/BeVietnamPro-Bold.woff2', './assets/fonts/BeVietnamPro-ExtraBold.woff2');
APP_SHELL.push('./dong-ho.html', './dong-ho-cau.js');
APP_SHELL.push('./luu-danh-sach.js', './xuat-nhap-du-lieu.js', './qr.html', './qr-experiences.js', './qr-experiences.css', './am-thanh-hieu-ung.js', './cap-nhat.js', './chon-bo-cau-hoi.js', './chu-to-tro-choi.css');
['gioi-thieu','vong-quay','keo-co','duong-dua','chinh-phuc','nghieng-dau','bong-bay','luyen-tap','binh-chon','ban-tay-phep-thuat','gio-tay','hop-qua','ai-nhanh-hon','che-do-giay','bang-con','not-nhac'].forEach(id => {
  APP_SHELL.push('./assets/qr/' + id + '.svg', './assets/qr/' + id + '-poster.svg');
});
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
});

self.addEventListener('activate', event => {
  // HMV-OFFLINE-SAFETY-04-20261008: activation must preserve existing caches.
  // Other caches can contain saved lessons or belong to another app on this origin.
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  // 2.17: nút "Cập nhật phiên bản mới" – tải lại tệp ứng dụng từ mạng (giống Ctrl+F5), chỉ trong APP_SHELL.
  if (event.data && event.data.type === 'REFRESH_SHELL') {
    const port = event.ports && event.ports[0];
    event.waitUntil(caches.open(CACHE_NAME).then(cache => Promise.all(APP_SHELL.map(file =>
      fetch(new Request(file, { cache: 'reload' })).then(response => {
        if (response && response.ok && !response.redirected) return cache.put(file, response);
      }).catch(() => {})
    ))).then(() => { if (port) port.postMessage({ ok: true }); }, () => { if (port) port.postMessage({ ok: false }); }));
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  // BAN-CHINH 1.9: yêu cầu tới máy chủ nội bộ (/api/…) luôn đi thẳng ra mạng, không lưu đệm.
  try { if (new URL(event.request.url).pathname.indexOf('/api/') === 0) return; } catch (e) {}

  const url = event.request.url;
  const isHtml = event.request.mode === 'navigate' || url.endsWith('index.html') || url.endsWith('/');

  if (isHtml) {
    // Network-First for HTML so updates show up immediately
    event.respondWith(
      fetch(event.request)
        .then(response => {
          // 2.90: địa chỉ quay về từ trang đăng nhập Google có mã dùng một lần, không lưu đệm.
          if (/[?&]code=/.test(url)) return response;
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.open(CACHE_NAME).then(cache => cache.match(event.request).then(cached => cached || cache.match('./index.html'))))
    );
  } else {
    // Cache-First for static assets
    event.respondWith(
      caches.open(CACHE_NAME).then(cache => cache.match(event.request).then(cached =>
        cached || fetch(event.request).then(response => {
          // BAN-CHINH: chỉ lưu phản hồi thành công; không lưu lỗi 404 (vd. khi chưa có ./vendor/mediapipe/).
          if (response && (response.ok || response.type === 'opaque')) cache.put(event.request, response.clone());
          return response;
        }))
      )
    );
  }
});




