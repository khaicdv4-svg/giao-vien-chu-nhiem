# HỌC MÀ VUI · BẢN CHÍNH 2.15

**Ngày:** 15/10/2026 · **Nhãn bản dựng:** `HMV-BAN-CHINH-2.15-20261015`

Đây là bản hợp nhất duy nhất. Nó gồm toàn bộ nội dung của các bản thử trước (03B → 09, Chặng 1 → 7B) cùng ba phần mới: Quiz Nghiêng Đầu hoàn chỉnh, Kho câu hỏi thiết kế lại và 140 câu hỏi mẫu.

**Trạng thái: ĐẠT kiểm thử phần mềm trên trình duyệt – CHỜ THẦY NGHIỆM THU.** Bản này chưa chạy trên Chrome của máy thầy và camera chưa thử với webcam thật (xem mục 5).

## Bản 2.90 – Đăng nhập Gmail để đồng bộ (30/12/2026)

- `app/tai-khoan-gmail.js` (mới), dùng `HmvDongBo.core` và `HmvDongBo.extend` của `dong-bo.js`. Đăng nhập Google qua Supabase Auth theo PKCE, không thêm thư viện. Tài khoản chỉ giữ mã ghép 26 ký tự; lấy được mã thì đăng xuất phiên ngay, không cất token. Sau đó là cơ chế đồng bộ cũ.
- Supabase: `supabase/migrations/20261230090000_hmv_tai_khoan_gmail.sql` thêm bảng `hmv_tai_khoan` (RLS, mỗi người chỉ đọc và tạo dòng của mình). Không đổi bảng và hàm đang chạy. **Chưa chạy trên máy chủ thật.** Phải bật nhà cung cấp Google và thêm địa chỉ app vào Redirect URLs.
- Riêng tư: mã ghép nằm trong bảng nên người quản trị Supabase về kĩ thuật mở được kho gắn Gmail. Kho chỉ ghép bằng mã thì không.
- Máy dùng chung: dữ liệu cũ cất nguyên ở IndexedDB `hmv-may-dung-chung`; localStorage `hmv_dung_chung` ghi bước đang làm (`vao`, `trong`, `ra`). Đang `vao` / `ra` thì `syncOnce` không chạy, mở lại app sẽ trả dữ liệu cũ. Đăng xuất chỉ dọn khi mọi mục đã khớp với kho.
- Sửa kèm: `loadConfig` trả về rỗng khi hai nơi gọi cùng lúc; nay cùng chờ một lần tải. `sw.js` không lưu đệm địa chỉ có `?code=`.
- Kiểm thử: `kiem-thu/dang-nhap-gmail.cjs` (Google và Supabase giả), luật bảng thử bằng Postgres trong bộ nhớ. Chưa thử với Google thật, iPhone, màn hình tương tác.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.90-dang-nhap-gmail`.

## Bản 2.89 – Đồng hồ lớp học (29/12/2026)

- `app/dong-ho.html`: công cụ trọn trong một tệp (kiểu, hình SVG, mã), chạy trong iframe `#dongHoKhung`, chỉ tải khi mở mục lần đầu. Phông Baloo 2 lấy từ `assets/fonts` (đã có từ 2.87).
- `app/dong-ho-cau.js`: thêm nút menu, section `#dongHo`, bọc `openView`. Khung gọi `hmvDongHoCau.bao()` (cập nhật nút nhỏ `#dongHoNut`) và `phongTo()` (lớp `hmv-dong-ho-to`, khung phủ kín màn hình vì iPhone không cho trang vào toàn màn hình). App gọi `hmvDongHo.roi()` / `vao()` khi rời, vào mục.
- Giờ tính theo `Date.now()`, không cộng dồn từng nhịp, nên khung bị ẩn vẫn đúng giờ. Tải lại trang thì lượt đang đếm mất, chỉ nhớ thời gian đã đặt.
- Nhạc và chuông có sẵn tạo bằng Web Audio, không thêm tệp âm thanh. Chữ số vẽ bằng đoạn thẳng SVG, không phụ thuộc phông.
- Lưu trữ mới: localStorage `hmv_dong_ho_v1` (cài đặt), IndexedDB `hmv-dong-ho` (tệp âm thanh riêng, tối đa 15 MB). Không đụng khóa cũ. Tệp âm thanh riêng chưa nằm trong sao lưu và Đồng bộ các máy.
- Kiểm thử: `kiem-thu/dong-ho.cjs`. Chưa nghe thử tiếng trên máy thật.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.89-dong-ho`.

## Bản 2.88 – Đồng bộ an toàn (25/12/2026)

- Lý do: một giáo viên quét mã đồng bộ xong thì mất hết câu hỏi tự soạn trên máy tính. Dựng lại được: `questionBankSaveAll` (index.html) `clear()` cả store rồi ghi lại `questionBankSets` trong bộ nhớ; tab cũ có danh sách cũ nên xóa mất bộ vừa nhận, `merge` hiểu là "đã xóa" và gửi đi. Chưa chắc là đúng ca của giáo viên đó.
- `questionBankSaveAll`: so với `questionBankKnown` (JSON lúc đọc), chỉ `put` bộ đã đổi, chỉ `delete` bộ trang này đã bỏ.
- `app/dong-bo.js`: `mergeMode` (both/pull/push) khi ghép qua `pairMode`; `state.held` giữ mục máy khác đã xóa (khóa khớp `GUARD`) tới khi `decideHeld`; `keepConflicts` giữ hai bản khi cùng sửa một bộ (mã `…-ban-<hash>`); bản sao ở IndexedDB mới `hmv-dong-bo-ban-sao` (15 bản "sua" + 15 bản "xoa/chieu"), không cất được thì không đồng bộ. Không đổi máy chủ, không đổi định dạng kho.
- Sửa kèm: gửi lên bị lỗi mạng thì đặt `state.rev = 0` để lần sau đọc lại đủ và gửi lại (trước đây phần đó bị bỏ quên). Nhiều tab: `navigator.locks` và sự kiện `storage` để tab khác đọc lại dữ liệu.
- `kho-cau-hoi.js`: `pruneHidden` giữ bộ mẫu đã soạn thêm câu thành bộ của thầy cô (`set-tu-mau-…`). Câu soạn thêm vào bộ mẫu vẫn chưa tự đồng bộ sang máy khác.
- Chọn chiều chỉ áp dụng cho lần đó; sau đó các máy vẫn đồng bộ hai chiều như cũ.
- Kiểm thử: `kiem-thu/dong-bo-an-toan.cjs` 11/11 (chạy với index.html cũ thì bài đầu báo mất bộ), `dong-bo-qr.cjs` 15/15. Máy chủ giả; chưa thử trên điện thoại thật.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.88-dong-bo-an-toan`.

## Bản 2.87b – Nút Tạo của Video Toán (25/12/2026)

- Thầy báo "bấm tạo chưa hoạt động". Dựng lại được hai trường hợp bấm mà không thấy gì: (1) màn hình hẹp, `#noticeBar` và `#busyOverlay` nằm ngoài vùng nhìn, phía trên nút; (2) bấm Phát trước, `playVideo` khóa mọi nút trong lúc chờ giọng AI mà không hiện tiến độ.
- Sửa `video-toan.js`: `#genNotice`, `#btnGenKey` dưới nút Tạo, `cuonToiVideo()`, cờ `dangChoGiong` và số lượt `luotPhat` để bấm Tạo thì bỏ lượt Phát đang chờ.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.87b-video-toan-nut-tao`.

## Bản 2.87 – Video minh họa Toán (25/12/2026)

- Gốc là một tệp HTML thầy Khái đưa. Tách thành `app/video-toan.html`, `video-toan.js`, `video-toan.css`, chạy trong iframe `#videoToanKhung` (chỉ tải khi mở mục lần đầu). `app/video-toan-cau.js` là cầu nối (`window.hmvVideoToanCau`): thêm nút menu, section `#videoToan`, bọc `openView` để dừng tiếng khi rời mục.
- AI: soạn kịch bản qua `hmvTroLyAI.generate` (tier quality), giọng qua `./api/ai/tts`; bỏ hẳn khóa và tên mô hình riêng của tệp gốc. Họ tên trong đề được `mask` rồi trả lại bằng tên gọi.
- `chuanHoaKichBan` kiểm dữ liệu AI trả về: dạng đếm chỉ nhận 1–10 vật mỗi nhóm (tệp gốc cắt còn 12 nên sẽ vẽ sai số), dạng không hợp lệ chuyển sang tóm tắt chữ.
- Kho: IndexedDB riêng `hmv-video-toan` (`video` theo lớp, `giong` là WAV theo giọng + lời đọc). Chưa nằm trong Xuất / Nhập dữ liệu, sao lưu ZIP và Đồng bộ các máy.
- Chạy không cần trang ngoài: `video-toan.css` là Tailwind 3 đã đóng gói (thêm lớp Tailwind mới vào HTML/JS thì phải dựng lại tệp này), phông Baloo 2 (OFL), `vendor/mp4/mp4-muxer.mjs` (MIT, đã thêm ngoại lệ trong `.gitignore`).
- Kiểm thử: `kiem-thu/video-toan.cjs` (Gemini giả). Trình duyệt kiểm thử trên Linux không có bộ mã hóa AAC nên phần tiếng của MP4 được giả lập; cần nghe thử tệp MP4 trên Chrome/Edge Windows.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.87-video-toan`.

## Bản 2.86 – Bỏ model Gemini đã ngừng (25/12/2026)

- `app/ai-tren-web.js`, `ai-server.cjs`: bỏ `gemini-3.1-flash-tts-preview` khỏi danh sách giọng đọc (Google ngừng 17/11/2026). Theo thầy Khái chọn: giọng chính `gemini-3.8-flash-lite-tts`, dự phòng `gemini-3.8-flash-tts`. Model soạn câu hỏi (`gemini-3.8-flash`, `gemini-3.5-flash-lite`) giữ nguyên vì chưa có ngày ngừng.
- Kiểm thử: `kiem-thu/model-con-dung.cjs` 5/5 (Gemini giả). Phần máy chủ của `t-ai.cjs` (A1–A17) đạt; phần chạy trên trình duyệt chưa chạy được vì máy kiểm thử không có Chromium.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.86b-giong-flash-lite`.

## Bản 2.85 – Đồng bộ các máy dễ dùng: mã 12 chữ số (16/12/2026)

- Lý do: thẻ Đồng bộ QR (2.70) nằm khuất cuối Trang chủ, ghi "máy tính – điện thoại", máy nhận phải quét QR hoặc gõ mã 26 ký tự. Màn hình tương tác không có camera nên khó dùng.
- `app/dong-bo.js`: mục "🔗 Đồng bộ các máy" ở nhóm nút dưới cùng menu trái (`#dbTopBtn`, `data-view="dongBoCacMay"`, nên bảng "Thêm" trên điện thoại tự có). Bấm mở hộp `#dbModal`: chọn "📤 Máy này đã có dữ liệu" (hiện mã 12 chữ số to, QR và nút chép link nằm trong "Cách khác") hoặc "📥 Máy này cần nhận dữ liệu" (ô nhập số to, bàn phím số; vẫn nhận mã dài/link trong "Có mã dài…").
- Mã ngắn: không đổi máy chủ. Máy có dữ liệu ghi mã ghép 26 ký tự lên `hmv_dong_bo_ghi` dưới mã kho `SHA-256("hmv-ma-ngan-id:"+12 số)`, mã hóa AES-GCM bằng `SHA-256("hmv-ma-ngan-key:"+12 số)`, kèm hạn 30 phút. Máy nhận đọc, kiểm hạn, ghép, rồi ghi đè `v1:x` để mã chỉ dùng một lần.
- 2.85b: ô nhập mã (`inputBlock`) hiện sẵn ở mọi màn của hộp: màn chọn máy, màn máy đã ghép (thầy báo máy đã ghép không thấy chỗ nhập), màn hiện mã có nút "📥 Nhập mã ở đây". Máy đã ghép nhập mã của kho khác thì chuyển sang kho đó (dữ liệu trên máy vẫn giữ và gộp lên).
- Thẻ ở Trang chủ đổi tên "Đồng bộ các máy của thầy cô", hai nút lớn mở cùng hộp. Lối tắt trong Cài đặt mở hộp.
- Kiểm thử: `kiem-thu/dong-bo-qr.cjs` 15/15 (thêm bài màn hình tương tác 1920 gõ 12 số, mã dùng xong bị xóa, mã sai/thiếu số). Chạy lại `xuat-nhap-du-lieu` 13/13, `luu-danh-sach` 11/11.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.85c-dong-bo-hien-qr` (2.85c: QR hiện sẵn dưới mã 12 số, không gập vào "Cách khác").

## Bản 2.84 – Xóa bộ câu hỏi có sẵn, Dọn Kho (16/12/2026)

- `app/kho-cau-hoi.js`: khóa localStorage mới `hmv_mau_da_xoa` (mảng mã bộ mẫu `mau-…` đã xóa). `seedDemo(force, only)` bỏ qua bộ trong danh sách (kể cả khi cờ `hmv_demo_sets_vN` mất hoặc bản mới thêm bộ mẫu); `only` để khôi phục từng bộ. `pruneHidden()` gỡ bộ mẫu bị ẩn khỏi `questionBankSets` và IndexedDB, gọi khi khởi động và mỗi lần vẽ Kho. `syncHidden()` so với danh sách đã thấy: ẩn bộ mới bị xóa, nạp lại bộ máy khác vừa khôi phục.
- Xóa bộ: `removeSets(ids)` thay `questionBankRemoveSet` ở Kho mới; xóa từng khóa trong IndexedDB (không clear cả store), giữ bản sao trong bộ nhớ cho thanh "↶ Hoàn tác" (mất khi tải lại trang). Kho trống hẳn thì gọi `questionBankLoad()` để tạo lại bộ "Câu hỏi hiện tại" như cũ.
- Hộp "🗑 Dọn Kho" (`cleanDialog`), "↶ Khôi phục bộ mẫu" (`restoreDialog`), nút "🗑 Xóa câu" trong Xem (`deleteQuestion`, bộ phải còn ≥ 1 câu).
- `dong-bo.js` LS_SYNC và `xuat-nhap-du-lieu.js` LS_DATA thêm `hmv_mau_da_xoa`; Nhập kiểu Gộp hợp hai danh sách; sau đồng bộ / nhập gọi `hmvKho.syncHidden()`.
- Chưa đổi: `tran-dau.js` vẫn có thể lấy bộ mẫu trong app làm "bộ demo" khi trò chơi để Tự động và thầy cô có dưới 10 câu (chọn "Chỉ dùng câu hỏi của tôi" để tắt). Nút xóa ở danh sách bộ kiểu cũ trong index.html vẫn xóa được nhưng không ghi vào danh sách đồng bộ.
- Kiểm thử: `kiem-thu/xoa-bo-mau.cjs` 14/14; chạy lại xuat-nhap-du-lieu 13/13, xuat-nhap-bo 31/31, them-cau-hoi 9/9, tieng-anh 11/11, luu-danh-sach 11/11.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.84-xoa-bo-mau`.

## Bản 2.83 – Xuất / Nhập toàn bộ dữ liệu (16/12/2026)

- File mới `app/xuat-nhap-du-lieu.js` (`window.HmvXuatNhap`), nạp sau `luu-danh-sach.js`, có trong APP_SHELL.
- Phạm vi giống đồng bộ QR: localStorage `tk_workspace_…`, `tk_classmeta_…`, `tk_students`, `tk_scores`, `tk_questions` và IndexedDB `tro-ly-giao-vien-audio/questionSets` trừ `mau-…`. Tệp `{format:'hmv-toan-bo-du-lieu', version:1, summary, localStorage, questionSets}`. Không gồm thi đua dài hạn (`tk_competition_…`), ảnh, clip, âm thanh (những thứ này vẫn ở `backup.html` ZIP).
- Nhập: `remapUser` đổi mã giáo viên trong khóa lớp/danh mục lớp về mã của máy đang dùng. `plan()` tính trước rồi mới ghi. Gộp: lớp mới thêm nguyên; lớp đã có thêm học sinh chưa có tên (so không phân biệt hoa thường, khoảng trắng), lớp chỉ có `defaultStudents` thì thay; bộ câu hỏi trùng `id` giữ bản `updatedAt` mới hơn. Thay thế: xóa các khóa trên và bộ không phải mẫu, rồi ghi tệp.
- Trước khi ghi, lưu bản trước khi nhập vào IndexedDB riêng `hmv-xuat-nhap/snap` (id `truoc-khi-nhap`), nút Hoàn tác khôi phục và xóa bản này.
- Đọc được tệp cũ `{students, scoreData, questionData}` (vào lớp đang chọn) và `HMV-question-set-v1`. `window.exportBackup` trỏ sang hộp mới; `importBackup` giữ nguyên.
- Nút "⇩ Lưu dữ liệu" trên topbar (trước chỉ `showToast`) đổi thành `#hmvDataTopBtn`. Thêm `#hmvDataCard` (Cài đặt, bỏ khối "Sao lưu và khôi phục" một lớp), `#hmvDataStudentsBtn`, `#hmvDataKhoBtn` (topbar bị ẩn trên điện thoại).
- Kiểm thử: `kiem-thu/xuat-nhap-du-lieu.cjs` 13/13 (5 phần thuần, 8 trên trình duyệt 1280 và 390). Chạy lại `luu-danh-sach` 11/11, `xuat-nhap-bo` 31/31, `luu-lop-6-nhom` 13/13, `dong-bo-qr` 13/14 (bài còn lại thiếu gói `pngjs` trên máy kiểm thử, không liên quan).
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.83-xuat-nhap-du-lieu`.

## Bản 2.82 – Câu A, B, C (3 phương án) cho lớp 1–3 (15/12/2026)

- `app/question-quick-stage6.js`: thêm `window.hmvAbcLowGrade(q, set)` (lớp lấy từ `q.grade` → `set.grade` → `getCurrentClassContext()`; mọi chữ số lớp đều ≤ 3 mới tính là lớp 1–3, nên "Lớp 1–5" không tính) và `window.hmvAbcOk(n, q, set)` (4 phương án, hoặc 3 khi lớp 1–3). `errors()` dùng luật này; `millionaire` vẫn bắt 4. `forGame`/`normalize` đổi SINGLE 3 phương án → ABCD khi lớp 1–3; câu tạo nhanh trong trò lấy lớp đang chọn thay cho mặc định "Lớp 4".
- `app/kho-cau-hoi.js`: `kindOf`, `validity` nhận ABCD 3 phương án khi lớp 1–3 (`abc3`).
- `app/question-bank-stage7.js`: khi lưu, SINGLE 3 phương án lớp 1–3 lưu thành `ABCD`; bộ đếm dạng và kiểm tra `questionBankUse` cùng luật.
- Chưa đổi: Trợ lý AI vẫn soạn 4 phương án; trình sửa câu cũ trong `index.html` (questionBank editor) vẫn đệm đủ 4 ô.
- Kiểm thử: `kiem-thu/abc-3-y-lop-1-3.cjs` 7/7 (lớp 1 nhận ở 9 trò, Kéo co hiện A, B, C; lớp 4 không đổi). Chạy lại `xuat-nhap-bo` 31/31, `tro-choi-chung` 6/6, `them-cau-hoi` 9/9, `tieng-anh` 11/11, `bang-con-tao-cau` 13/13, `luu-lop-6-nhom` 13/13, `thanh-ben-vua-man-hinh` 13/13.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.82-abc-lop-1-3`.

## Bản 2.81 – Lưu câu nhập tay không cần bấm Phân tích (15/12/2026)

- Nguyên nhân thầy báo: dán câu rồi bấm "Xác nhận lưu" khi chưa bấm "Phân tích và xem trước" thì `draft` rỗng, `save()` chỉ báo "Chọn ít nhất một câu mới để lưu" (ảnh chụp: dòng tóm tắt còn "Chưa phân tích."). Câu "Đáp án:B" không dấu cách vẫn đọc đúng.
- Sửa `app/question-bank-stage7.js`: nút `#q7Save` khi `draft` rỗng thì tự `analyze()` nội dung ô dán (hoặc đọc tệp đã chọn); không có câu lỗi thì lưu luôn, có câu lỗi thì giữ bảng xem trước và báo số câu cần sửa. Thông báo của `save()` phân biệt chưa có câu / có câu cần sửa / chưa tích chọn.
- Kiểm thử: thêm 2 mục vào `kiem-thu/xuat-nhap-bo.cjs` (31/31 đạt). `them-cau-hoi.cjs`, `tieng-anh.cjs`, `thanh-ben-vua-man-hinh.cjs`: đạt.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.81-luu-cau-nhap-tay`.

## Bản 2.80 – Thanh bên trái vừa màn hình (15/12/2026)

- Nguyên nhân: `.sidebar` cố định cao 100vh nhưng một khối CSS cũ trong `index.html` đặt `overflow:visible!important`, nên khi nội dung cao hơn màn hình (≈750px) phần đáy (nhóm `.nav-tools` có nút Cập nhật do `cap-nhat.js` gắn) bị cắt, không cuộn được.
- Sửa ở cuối `app/ban-chinh.css` (chỉ khi rộng ≥ 681px): `.sidebar` cao 100dvh, `overflow:hidden`; `.nav-main` co giãn và tự cuộn; `.nav-tools` cố định ở đáy. Màn hình thấp hơn 820px: thu gọn khoảng cách và chiều cao nút (40px). Điện thoại không đổi (dùng thanh đáy).
- Kiểm thử: `kiem-thu/thanh-ben-vua-man-hinh.cjs` (1920×1080, 1366×768, 1280×720, 1366×650, 1280×600, 1024×560): 13/13 đạt; bản cũ trượt 4 mục. Chạy lại `xuat-nhap-bo.cjs`, `luu-danh-sach.cjs`, `them-cau-hoi.cjs`: đạt.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.80-thanh-ben`.

## Bản 2.79 – Xuất/Nhập bộ câu hỏi cạnh nhau, sửa nhập tệp xuất, sửa nhận trùng (15/12/2026)

- `app/kho-cau-hoi.js`: đầu Kho có nhóm `.kho-io` gồm "📥 Nhập từ tệp" (`data-kho-file`) và "📤 Xuất ra tệp" (`data-kho-exportpick`, mở hộp chọn bộ `exportPicker()`); menu ⋯ đổi "Xuất dữ liệu" thành "📤 Xuất ra tệp" và thêm "📥 Nhập từ tệp" ngay sau. Định dạng tệp xuất giữ nguyên `HMV-question-set-v1`.
- `app/question-bank-stage7.js`:
  - `parseJSON` nhận dạng `{ format, set: { questions } }`; lấy lớp, môn, chủ đề… của bộ làm mặc định; giữ nguyên đề bài, phương án, `correctAnswers`, `answerText`, `pairs` của tệp xuất (không đọc lại như văn bản); giữ `explanation`; tên bộ mới lấy theo tên bộ gốc (`draft.setName`).
  - Sửa lỗi cũ: `item.pairs` là mảng rỗng vẫn bị coi là Ghép đôi.
  - `validateEdited` chuyển ra phạm vi module để `parseJSON` dùng chung.
  - `duplicates` so khóa `fullDupKey` = đề bài + phương án + cặp ghép + đáp án tham chiếu (trước chỉ so đề bài). Lưu mà mọi câu bị bỏ vì trùng thì báo rõ cách bỏ dấu "Bỏ qua câu trùng".
- `app/ban-chinh.css`: kiểu `.kho-io`, `.kho-io-list` (máy tính và điện thoại 390px).
- Kiểm thử: `kiem-thu/xuat-nhap-bo.cjs` (27 mục: mọi bộ mẫu xuất rồi nhập lại; giao diện 1280px và 390px; lỗi trùng thầy báo). Chạy lại `them-cau-hoi.cjs`, `tieng-anh.cjs`, `luu-danh-sach.cjs`: đạt.
- Bộ nhớ đệm offline: `hmv-ban-chinh-2.79-xuat-nhap-bo`.

## Bản 2.78 – Nút Lưu danh sách học sinh (15/12/2026)
- Thầy báo: bản trường chưa có nút lưu danh sách, nhập xong trò chơi không có học sinh. Kiểm tra: từ 2.73 danh sách đã tự lưu theo lớp (`saveAll` → `tk_workspace_…`), nhưng (1) không có nút/báo đã lưu nên giáo viên không biết; (2) máy mới có 32 tên mẫu `defaultStudents`, `autoMoveLegacy` chép luôn tên mẫu vào lớp, dán danh sách thật thì bị nối sau tên mẫu → vòng quay, trò chơi gọi lẫn tên mẫu.
- File mới `app/luu-danh-sach.js` (nạp sau `dong-bo.js`, có trong `APP_SHELL` của `sw.js`): nút `#studentSaveBtn` + dòng `#studentSaveStatus` + lời nhắc `#studentDemoNote` trong thẻ Nhập danh sách. Bấm Lưu: có chữ trong `#studentPaste` thì gọi `importStudentNames`, rồi `saveAll()`, đọc lại khóa `tk_workspace_<mã>_<năm>_<lớp>` so số học sinh, rồi `hmvReloadWorkspace()` (đọc lại từ bộ nhớ, vẽ lại mọi màn). Không lưu được (bộ nhớ đầy, ẩn danh) thì báo đỏ, gợi ý tải file sao lưu.
- Bọc `importStudentNames`: lớp chỉ gồm tên mẫu (≥12 tên, tên nào cũng thuộc `defaultStudents`) thì xóa tên mẫu trước khi thêm. Áp dụng cho nút Thêm từ nội dung dán và Chọn file. Bọc `renderStudents` để gắn nút và cập nhật lời nhắc khi đổi lớp. `window.hmvSaveStudentList` gọi được từ chỗ khác.
- Không đổi khóa lưu trữ nào. Dữ liệu 2.73 mở lên vẫn đúng.
- Kiểm thử: `kiem-thu/luu-danh-sach.cjs` 11/11 (máy mới thay tên mẫu, mở lại còn; vòng quay `pickerPeoplePool`, chia nhóm, điểm danh, số trên Trang chủ đổi ngay; nối thêm bỏ trùng; 2 lớp riêng; ô dán chỉ có tiêu đề; dữ liệu 2.73; 390px). `luu-lop-6-nhom` 13/13, `tro-choi-chung` 6/6, `dong-bo-qr` 13/14 (bài còn lại thiếu gói `pngjs`, như trước).

## Bản 2.77 – Hộp Câu hỏi gọn lại, nối PPCT Hub (09/12/2026)
- Thầy báo (ảnh): thẻ "Chọn từ Kho" hiện cả hàng chung Lớp/Môn/Bài (`.c6-meta`) lẫn bộ lọc Bộ/Lớp/Môn/Dạng của Kho → trùng; phần tạo nhanh chưa nối PPCT Hub.
- `question-quick-stage6.js`: `openTab()` đặt `.c6-meta[hidden]` khi thẻ là `bank`. `#c6Subject` đổi từ ô gõ sang `<select>` (danh sách `hmvTroLyAI.subjects`). Hàng chung có nút `#c6Ppct` + `#c6PpctChip` (✕ bỏ tiết); biến `sgk` = { images, note, focus, topic }, bỏ khi đổi Lớp/Môn hoặc sửa Bài. `runAi()` truyền `sgk` cho `quickQuestions`. Phím Esc không đóng hộp Câu hỏi khi hộp PPCT đang mở.
- `ppct-hub-nguon.js`: `open(opts)` nhận `{ grade, subject, onUse(list, { note, form, focus }) }`; có `onUse` thì hộp nổi trên (z-index 31000) và trả kết quả qua `onUse`, không đụng Trợ lý AI. Gọi `open()` không tham số vẫn như cũ.
- `tro-ly-ai.js`: `quickQuestions(f)` nhận `f.sgk` → gửi kèm tối đa 8 ảnh trang (inlineData), dùng đoạn lời dặn SGK sẵn có của `questionPrompt`, ghép `focus` của tiết với lời dặn của trò.
- `bang-con.js`: nút `data-bk="ppct"` trong thẻ AI soạn giúp, điền `cfg.ai` và gửi kèm trang SGK.
- Kiểm thử: `tao-cau-nhanh-moi-tro.cjs` 22/22 (thêm: ẩn hàng trùng ở thẻ Kho; PPCT giả có đăng nhập → điền Lớp/Môn/Bài, AI nhận 2 ảnh SGK + TRỌNG TÂM; Trợ lý AI vẫn nhận tiết như cũ). `bang-con-tao-cau` 13/13, `t-hai-chieu` PASS, `tro-choi-chung` 6/6, `them-cau-hoi` 9/9.

## Bản 2.76 – Hỗ trợ giáo viên Tiếng Anh (09/12/2026)
- `tro-ly-ai.js`: `isEnglish(subject)`, `Q_SYSTEM_EN`, `qSystem(f)` (Toán và môn khác vẫn dùng `Q_SYSTEM` cũ), `englishRules(grade)` thêm vào `questionPrompt` khi môn Tiếng Anh (Global Success, dạng câu, lớp ≤3 được lệnh tiếng Việt ngắn, không câu cần nghe/nhìn tranh). `reviewPrompt` thêm mục 7 cho Tiếng Anh. Ma trận đề môn Tiếng Anh thêm lời dặn chia theo kĩ năng. `_test` xuất thêm `qSystem`, `reviewPrompt`.
- `doc-to.js`: `loadVoices` chọn thêm `S.en` (en-US > en-GB > en khác, ưu tiên giọng trên máy). `runs(text, ctxEn)` tách chữ theo dấu câu, gán `vi`/`en` (`isEn`: không có chữ có dấu tiếng Việt và ≥2 từ tiếng Anh, bỏ qua cm/kg…; trong câu đã có tiếng Anh thì đoạn một từ cũng tính là `en`), gộp đoạn liền nhau. `plan(c)` = câu hỏi + phương án; "Đúng"/"Sai" luôn `vi`. Phần `en` dùng `sayEn` (không đổi `+`, `…` thành lời Việt; chỗ trống thành "..."), tốc độ tối đa 0,9. `speakBrowser(text, token, rs)` đọc từng đoạn đúng giọng; câu không có tiếng Anh hoặc máy không có giọng Anh thì đi đường cũ y hệt (build/segs cũ). Giọng AI Gemini nhận cả câu. Phần cài đặt có dòng báo giọng Anh (`enNote`). Nút loa vẫn chỉ hiện khi có giọng Việt hoặc khóa Gemini.
- `bang-con.js`: `fromBank` giữ `subject`; `isEnglishQ(q)` (môn Tiếng Anh, hoặc câu và đáp án đều không dấu, đáp án có chữ, không phải true/false); `askAi` thêm `EN_RULE` (chấm chính tả từng chữ cái, bỏ hoa thường, nét chữ dễ nhầm) cho câu viết đáp án. Kiểu A–D không đổi.
- `bo-cau-hoi-mau.js`: `version: 3`, thêm `TIENG_ANH` và `makeEnglishSet` (mau-13/14/15, `since: 3`); bộ Đạo đức gắn `since: 2`. `kho-cau-hoi.js` `seedDemo`: không ép nạp mà máy có cờ `hmv_demo_sets_v{n}` cũ thì chỉ nạp bộ có `since` > n.
- Kiểm thử: `kiem-thu/tieng-anh.cjs` 11/11 (AI giả, giọng giả `fake-speech.js`). `bang-con-tao-cau` 12/12, `tao-cau-nhanh-moi-tro` 19/19, `them-cau-hoi` 9/9, `tro-choi-chung` 6/6, `luu-lop-6-nhom` 13/13. `nguon-file-tro-ly` lỗi 1 mục PDF giống hệt trước khi sửa (không liên quan).
- Chưa thử: giọng Anh thật trên Windows/điện thoại, khóa Gemini thật. 30 câu mẫu cần giáo viên Tiếng Anh xem lại.

## Bản 2.75 – Tạo câu hỏi nhanh cho mọi trò (09/12/2026)
- Chỗ chung là hộp "🧩 Câu hỏi cho lượt chơi" của `question-quick-stage6.js` (nút "⚙ Câu hỏi" trên mọi trò). Thêm hai thẻ đứng đầu: `type` (Gõ nhanh: `#c6QKind`, `#c6QText`, `#c6QOpt0–3`, `#c6QKey`, `#c6QAdd`, Enter trong ô là thêm) và `ai` (`#c6AiKind` ABCD/TRUEFALSE/MIX, `#c6AiCount`, `#c6AiGo`, `#c6AiNote`). Câu tạo ra đẩy vào `draft` rồi `renderPreview()` như câu dán, nên vẫn qua `errors(q, game)` và luồng `#c6UseThis` / `#c6SavePlay` / `#c6SaveBank` sẵn có.
- AI gọi `hmvTroLyAI.quickQuestions` (2.74), lấy Lớp/Môn/Bài từ `#c6Grade/#c6Subject/#c6Topic`; Bài để mặc định "Lượt chơi nhanh" thì nhắc gõ bài. Quiz Nghiêng Đầu, Bàn tay phép thuật mặc định Đúng/Sai (khóa A–D); Chinh phục khóa "Trộn". Lỗi khóa thì có nút "🔑 Kết nối Gemini" mở `hmvTroLyAI.open('setup')`.
- Thẻ mặc định đổi từ "Dán câu hỏi" sang "Gõ nhanh"; thẻ lần trước vẫn được nhớ trong phiên. `#c6Grade` lấy theo khối đang chọn. Nút "Lưu và chơi ngay" đổi chữ thành "▶ Chơi ngay" (đúng hành vi: chỉ lưu Kho khi tích ô).
- `window.hmvC6Open(tab)` mở hộp ở thẻ chỉ định. `chon-bo-cau-hoi.js`: chân hộp "📚 Chọn bộ câu hỏi" có nút `data-pick-quick` "⚡ Tạo câu hỏi nhanh" (chỉ hiện khi đang mở đúng trò đó).
- CSS `.c6-qt*` trong `question-quick-stage6.css`, có cỡ 700px và 430px.
- Kiểm thử: `kiem-thu/tao-cau-nhanh-moi-tro.cjs` 19/19 (12 trò dùng Kho: gõ 2 câu → Chơi ngay → trò dùng đúng câu, không tự ghi Kho; AI giả; lưu Kho khi tích; nút trong hộp chọn bộ; 390px). `t-hai-chieu` PASS, `tro-choi-chung` 6/6, `them-cau-hoi` 9/9, `bang-con-tao-cau` 12/12, `luu-lop-6-nhom` 13/13.

## Bản 2.74 – Bảng con: tạo câu hỏi nhanh ngay trong trò chơi (09/12/2026)
- `bang-con.js`: khung Câu hỏi của màn hình thiết lập vẽ bằng `qBoxHtml()`, hai thẻ "✍ Gõ nhanh" (`newRowHtml()`, ô `#bkNewQ`, `#bkNewA` hoặc `#bkNewA0–3` + `#bkNewC` khi kiểu A–D) và "🤖 AI soạn giúp" (`#bkAiGrade/Subject/Topic/Count`, lưu trong `cfg.ai` của khóa `hmv_bang_con_cfg`). Câu tạo ra ghi vào `cfg.own` theo đúng dạng dòng cũ (`Câu | Đáp án`, `Câu | A | B | C | D | chữ`), nên `source()` và ô "Dán nhiều câu" (giờ nằm trong `<details>`) dùng chung. Dấu `|` trong câu được đổi thành `/`.
- Khi có câu tự tạo, `begin()` chơi hết các câu đó, không cắt theo "Số câu" (Số câu chỉ áp dụng cho bộ trong Kho).
- Lỗi đã tránh: vẽ lại khung lúc ô đang có con trỏ làm trình duyệt bắn sự kiện `change` khi ô cũ bị gỡ; `collect()` cũ đọc lại ô `#bkOwn` cũ và xóa mất câu vừa thêm. Nay `collect(withOwn)` chỉ đọc `#bkOwn` khi chính ô đó đổi, khi bấm "Cập nhật danh sách" hoặc Bắt đầu.
- `tro-ly-ai.js`: thêm `hmvTroLyAI.quickQuestions(f)` (dùng lại `questionPrompt`, `Q_SCHEMA`, `normalizeQuestions`, ẩn tên học sinh bằng `mask`) và `hmvTroLyAI.saveQuestions(list, meta, name)` (ghi một bộ vào IndexedDB `questionSets` qua `toKho`, nguồn "Tạo nhanh trong trò chơi"), `hmvTroLyAI.subjects`. Bảng con gọi kiểu `SHORT` (viết đáp án) hoặc `ABCD`, kèm lời dặn đáp án ngắn để viết bảng. `toKho`: nhãn phương án cắt theo số phương án thật (câu 2–3 phương án gõ tay).
- Đang chơi: nút `data-bk="newq"` mở `#bkAddBox` (ô `#bkMidQ`…), câu thêm chèn sau câu đang chiếu, đánh dấu `added`; màn kết quả có nút `data-bk="saveadded"` lưu các câu này thành bộ "Bảng con · câu thêm ngày …".
- Kiểm thử: `kiem-thu/bang-con-tao-cau.cjs` 12/12 (AI giả trong trang, không gọi Gemini; 1280px và 390px). `tro-choi-chung` 6/6, `them-cau-hoi` 9/9, `luu-lop-6-nhom` 13/13 vẫn đạt.

## Bản 2.73 – Lưu danh sách theo lớp, 5–6 nhóm (09/12/2026)
- Lỗi: khi lớp đang chọn chưa có khóa `tk_workspace_…`, app ở "legacyMode" và `saveWorkspace()` ghi vào khóa chung `tk_students`. Thêm danh sách cho lớp 4.2 rồi chuyển 4.3 (danh sách rỗng) và thêm tiếp thì `tk_students` bị đè; mở lại app hay chuyển lớp thì `loadWorkspace` không thấy khóa lớp nên ra rỗng. Đồng bộ chỉ chuyển một khóa `tk_students` nên điện thoại cũng sai.
- Sửa (`index.html`, khối Workspace): `saveWorkspace()` luôn ghi `tk_workspace_<user>_<năm>_<lớp>`; bỏ qua khi lớp chưa có khóa và danh sách, câu hỏi đều rỗng (tránh lớp rỗng đè lớp thật qua đồng bộ). Không xóa `tk_students`.
- Tự chuyển dữ liệu cũ: lúc mở app, lớp đang chọn chưa có khóa mà `tk_students` có danh sách thì chép vào lớp đó, kèm `tk_migration_backup_…` (source `auto-2.73`). Bỏ qua nếu đúng danh sách đó đã có ở một khóa lớp khác (vừa nhận qua đồng bộ).
- `readWorkspace()` tìm thêm cùng năm học + lớp dưới mã tài khoản khác (đổi "Mã người dùng Google" trong Hồ sơ, hoặc máy khác), chọn bản `updatedAt` mới nhất.
- `window.hmvReloadWorkspace()`: `dong-bo.js` gọi khi nhận bất kỳ khóa `tk_workspace_…` để vẽ lại lớp đang mở.
- 5–6 đội: hàm chung `hmvTeamPad(set, def)` bù tên/màu/biểu tượng/phím cho đội 5, 6 khi thiết lập cũ chỉ lưu 4. Ai nhanh hơn (phím đội 5, 6: X, L), Đường đua, Hộp quà, Lật mảnh ghép: tối đa 6. `gio-tay-gianh-quyen.js`: 6 vùng camera, phím 1–6. Chia nhóm 2–6, cột Tổ 1–6. Kéo co giữ 2–4 (thể thức bán kết/chung kết).
- CSS cuối `ban-chinh.css`: ô điểm 6 đội một hàng trên máy chiếu, tên đội trong vùng camera thu nhỏ khi 5–6 đội.
- Kiểm thử: `kiem-thu/luu-lop-6-nhom.cjs` 13/13 (bản cũ trượt ngay bài đầu). `dong-bo-qr.cjs` 13/14 (bài còn lại thiếu gói `pngjs` trên máy kiểm thử, không liên quan), `tro-choi-chung` 6/6, `t-tug` 44/44, `t-dien-thoai` 14/14. `t-tro-moi` lỗi sẵn từ trước (bản cũ cũng lỗi).

## Bản 2.72 – Thẻ Đồng bộ ra Trang chủ (08/12/2026)
- qr-experiences.js: khung "Trải nghiệm HỌC MÀ VUI" có thêm `#hmvQrHomeRow` (flex, xuống dòng trên điện thoại) chứa ô QR của app; tạo xong phát sự kiện `hmv-qr-home-ready`.
- dong-bo.js: `mountCard()` đặt `#dongBoCard` (class `db-card db-home`) vào `#hmvQrHomeRow`; nghe `hmv-qr-home-ready` để gắn lại nếu Trang chủ vẽ lại. Không có khung đó thì đặt trong Cài đặt như cũ. Cài đặt còn thẻ lối tắt `#dongBoLoiTat` (nút `data-db="goto"`). Ghép bằng link `#ghep=` giờ mở Trang chủ và cuộn tới thẻ.
- Mã QR ghép vẫn chỉ hiện khi bấm "Tạo mã ghép" / "Hiện mã QR" (mã bí mật, không để lộ khi chiếu màn hình).
- CSS `.db-home` trong ban-chinh.css, `.hmv-qr-home-row` trong qr-experiences.css. Kiểm thử `kiem-thu/dong-bo-qr.cjs` 14/14 (thêm bài kiểm vị trí cạnh nhau + lối tắt).

## 0q. Bản 2.59 – Hiệu ứng vui nhộn Chế độ giấy (che-do-giay.js, phần "Hiệu ứng vui nhộn")
- Nhận thẻ: ô học sinh nảy lên, tung biểu tượng ✨, thẻ tên bay vào vòng đếm, tiếng "bíp" cao dần; mốc nửa lớp / cả lớp có băng rôn (+ tiếng cổ vũ cheer.mp3 khi đủ lớp).
- Chốt đáp án: đáp án đúng phát sáng, danh sách bạn đúng hiện lần lượt; ≥80% đúng: băng rôn "Xuất sắc", pháo giấy, tiếng đúng + cổ vũ; 50–80%: "Giỏi lắm"; <50%: "Cùng xem lại nhé" (không chê).
- Kết thúc: băng rôn "Hoàn thành", pháo giấy 2 đợt, tiếng mừng chiến thắng (hmvMung).
- Tắt hết tiếng bằng mục "Âm thanh" trong cài đặt trò chơi.

## 0p. Bản 2.58
- quet-the.html: tự chỉnh chữ theo độ xoay thật của điện thoại (trọng lực devicemotion, iOS đảo dấu) trừ góc màn hình (window.orientation / screen.orientation.angle) → cầm ngang/dọc, khóa xoay hay không đều đúng. Nút "🔤 Chỉnh chữ" (chỉ hiện lúc quét thử) để chỉnh tay 90° nếu máy không có cảm biến. Lúc quét thử nhãn hiện cả chữ đọc được.
- Nhận nhanh hơn: thẻ mới 2 phiếu cách ≥0,2 s; đổi đáp án 3 phiếu ≥0,6 s.
- Thử giả lập ảnh xoay 90° (cầm ngang, khóa xoay): không cảm biến sai 19/19, có cảm biến đúng 19/19.
- doc-to.js: giọng AI tách 2 đoạn (câu hỏi | đáp án) gọi Gemini song song, phát câu hỏi ngay khi có → có tiếng sớm hơn khoảng một nửa.

## 0o. Bản 2.57 – Chống nhận nhầm đáp án (quet-the.html)
- Bỏ "nhận ngay khi mã khớp" của 2.56 (đó là lý do nhận nhầm: thẻ đang giơ lên/xoay bị chốt chữ sai).
- Bỏ phiếu: thẻ mới cần ≥3 phiếu cùng chữ trong ≥0,4 s; đổi đáp án cần ≥5 phiếu trong ≥1 s; mã sai 1 bit = nửa phiếu; thẻ nghiêng >25° hoặc méo, hay 1 số xuất hiện 2 lần trong khung thì bỏ.
- Khóa xoay màn hình: cảm biến thấy điện thoại nằm ngang mà màn hình vẫn dọc (hoặc ngược lại) → tạm ngưng nhận và nhắc. Bỏ lời nhắc "xoay ngang" của 2.56.
- Thử giả lập 35 thẻ (giơ sai hướng 0,5 s, xoay, rồi đúng): 2.56 từng nhận sai 35/35 trước khi sửa lại; 2.57 nhận sai 0, cuối cùng đúng 35/35.

## 0n. Bản 2.53–2.56
- 2.53–2.55: đăng nhập Gmail vào PPCT Hub. Google đã bật; hook Supabase `hub_chan_dang_ky` (Before User Created) chỉ cho Gmail có trong `hub_gmail_duoc_phep` tạo tài khoản; luôn hiện bảng chọn tài khoản Google (prompt=select_account).
- 2.56 (quet-the.html): quét nối tiếp thay vì setInterval; luân phiên cả khung → nửa trái ×1,5 → nửa phải ×1,5 để đọc thẻ nhỏ ở cuối lớp (thử với 35 thẻ nhỏ: bản cũ 14/35, bản mới 32/35); mã khớp tuyệt đối nhận ngay; nút 🔍 phóng to ống kính (Android); nhắc xoay ngang điện thoại.

## 0m. Bản 2.52 – Sửa "Mất mạng" ở Chế độ giấy
- Nguyên nhân: dự án Supabase hoc-ma-vui-dev (kênh nối máy tính ↔ điện thoại) là gói miễn phí, bị Supabase tạm dừng vì lâu không dùng.
- Sửa: kênh nối chạy trên dự án PPCT Hub (jxadtcyteinalzketfbh, dùng hằng ngày nên không bị dừng). hoc-ma-vui-dev chỉ còn là dự phòng: nối thất bại 2 lần thì tự đổi sang.
- Code: app/rt-che-do-giay.js (SERVERS).

## 0l. Bản 2.51 – Quản lý Gmail ngay trong app
- Menu bên trái có nút "👥 Quản lý Gmail GV" (trên điện thoại nằm trong mục "Thêm"); trang Cài đặt & dữ liệu có thẻ "Mở quản lý Gmail".
- Bấm vào là mở thẳng hộp duyệt Gmail (chưa đăng nhập thì đăng nhập tài khoản quản lý trước). Link #quan-ly-gmail vẫn dùng được.
- Code: app/ppct-hub-nguon.js (adminDirect, navInject).

## 0k. Cập nhật 2.50 (25/11/2026) – Đường vào thẳng màn hình duyệt Gmail

- Mở `https://giao-vien-chu-nhiem.vercel.app/#quan-ly-gmail` (lưu thành dấu trang) → app mở Trợ lý AI, hộp PPCT Hub và bảng "Gmail được phép" ngay (cần đăng nhập tài khoản tổ trưởng/quản trị).
- Nút "👥 Quản lý Gmail được phép" hiện số tài khoản đang chờ duyệt. Khi mở bảng duyệt, phần chọn tiết được ẩn đi cho rộng chỗ; nút "← Quay lại chọn tiết".

## 0j. Cập nhật 2.49 (25/11/2026) – Đăng nhập kho bằng Gmail giáo viên, tổ trưởng duyệt dễ

- Kho PPCT Hub (Supabase tao-de-thu-nghiem), migration `hub_gmail_duoc_phep_va_duyet`:
  - Bảng `hub_gmail_duoc_phep` (danh sách Gmail được phép; chỉ truy cập qua hàm). Đã thêm sẵn 5 tài khoản đang dùng.
  - Tài khoản mới (đăng nhập Gmail lần đầu): Gmail có trong danh sách → tự duyệt; chưa có → chờ duyệt. Cơ chế cũ `email_vai_tro` (gán vai trò theo Gmail) vẫn chạy song song.
  - Xem SGK (sgk_books, sgk_sections, sgk_pages, ảnh sgk-pages) cần tài khoản đã duyệt (`hub_tai_khoan_hoat_dong()`).
  - Hàm cho tổ trưởng/phó tổ/quản trị: `hub_toi`, `hub_quyen_ds`, `hub_quyen_them` (nhiều dòng "gmail, họ tên"; duyệt luôn tài khoản đang chờ), `hub_quyen_xoa` (bỏ quyền, khóa tài khoản giáo viên, không khóa tổ trưởng/quản trị).
- App: hộp "Chọn tiết từ PPCT Hub" hiện trạng thái tài khoản (chờ duyệt); tổ trưởng/quản trị có nút **👥 Quản lý Gmail được phép**: thêm nhiều Gmail, duyệt tài khoản chờ, bỏ quyền.
- Còn cần: bật nhà cung cấp Google trong Supabase (Client ID/Secret từ Google Cloud) và thêm Redirect URL của app.

## 0i. Cập nhật 2.48 (25/11/2026) – Chơi ngay có Chế độ giấy; Tạo câu hỏi nhanh gọn hai nguồn; đăng nhập kho bằng Gmail

- Kho câu hỏi / Trợ lý AI → "Chơi ngay": thêm **Chế độ giấy (thẻ A–B–C–D)** (nhận câu A–B–C–D và Đúng/Sai). Bấm là mở màn hình cài đặt của trò với đúng bộ vừa chọn. Ô "Chọn bộ câu hỏi khác" trong cài đặt Chế độ giấy hiện đúng tên trò.
- Tạo câu hỏi nhanh, mục 1 "Nguồn bài học" chia hai lựa chọn: **📚 Chọn từ kho chương trình** (chọn tiết từ PPCT Hub, thẻ tóm tắt lớp · môn · tiết · trang SGK) và **✏️ Tự nhập bài học** (lớp, môn, tên bài, nội dung, ảnh, Word/PDF). Mục 2 "Câu hỏi muốn soạn" dùng chung. Mỗi chế độ chỉ gửi nguồn của chế độ đó cho AI; lựa chọn được nhớ.
- Bài nhiều tiết không phải Tiếng Việt (Lịch sử và Địa lí, Khoa học…): chia trang của bài theo tiết (vd. Bài 1 tr.6–11, 2 tiết → tiết 1 tr.6–8, tiết 2 tr.9–11).
- Đăng nhập kho bằng Gmail: nút "🟢 Đăng nhập bằng Gmail" chỉ hiện khi dự án PPCT Hub đã bật Google (đọc /auth/v1/settings). Đăng nhập xong app tự quay về Trợ lý AI và mở lại hộp chọn tiết.

## 0h. Cập nhật 2.47 (25/11/2026) – Soạn câu hỏi đúng tiết đã chọn; mã QR cho Chế độ giấy

- PPCT Hub → Trợ lý AI: tên bài giữ nguyên tên tiết trong PPCT (vd. "LTVC: Danh từ", "Luyện tập (tr.10)"). Lời nhắc gửi AI có mục TRỌNG TÂM liệt kê từng tiết đã chọn kèm trang và quy tắc theo loại tiết (Đọc / Luyện từ và câu / Viết / Nói và nghe / Luyện tập / Ôn tập; tiết k/n của bài), dặn không hỏi phần khác của bài có trong trang ảnh.
- Tiết Toán ghi trang: chỉ lấy đến trước trang của tiết kế tiếp (vd. "Ôn tập… (tr.6)" chỉ trang 6, "Luyện tập (tr7)" trang 7–8).
- Nếu thầy cô sửa ô "Bài học / chủ đề" sau khi chọn, mục trọng tâm tự bỏ để không lệch với tên bài mới.
- Chế độ giấy có mã QR `che-do-giay` (thẻ thư viện, hộp phóng to, trang qr.html – nay 15 mã, áp phích in A4), màn hình mở đầu có mô tả, lời chào đọc to và hướng dẫn chơi. Tệp: `app/qr-experiences.js`, `kiem-thu/generate-qr.cjs` (hình "paper"), `app/assets/qr/che-do-giay*.svg`.

## 0g. Cập nhật 2.46 (25/11/2026) – Trợ lý AI lấy nguồn bài từ PPCT Hub

- Tạo câu hỏi nhanh → nút **📚 Chọn bài từ PPCT Hub**: chọn lớp, môn, tuần, đánh dấu một hay nhiều bài theo phân phối chương trình của tổ (bảng công khai `ppct_kho_chung_tiet`).
- Đăng nhập tài khoản PPCT Hub (email + mật khẩu, có ô "Ghi nhớ trên máy này") → app nối mỗi bài với trang SGK (`sgk_books`, `sgk_sections`) và tải ảnh trang (kho riêng `sgk-pages`) theo đúng quyền của tài khoản. App không mở thêm quyền nào trên PPCT Hub.
- Cách nối bài ↔ trang: số trang ghi trong tên bài PPCT ("(tr.12)", "Trang 33") → "Bài k" → trùng tên bài đọc → bài liền trước (tiết LTVC, Viết, Nói và nghe của cùng bài). Tập 1/2 theo học kì.
- Ảnh trang (tối đa 8 trang, mỗi bài tối đa 4) gửi kèm cho AI; lời nhắc yêu cầu bám sát nội dung, ví dụ, dạng bài trong trang. Giới hạn ảnh gửi AI nâng từ 6 lên 14 (`ai-tren-web.js`, `ai-server.cjs`).
- Tệp: `app/ppct-hub-nguon.js` (mới), `app/tro-ly-ai.js`, `app/ai-tren-web.js`, `ai-server.cjs`, `app/index.html`, `app/sw.js` (`hmv-ban-chinh-2.46-ppct-hub`).
- Kiểm thử: máy chủ PPCT Hub giả lập (dữ liệu mẫu lấy từ kho thật: Toán, Tiếng Việt, Lịch sử và Địa lí lớp 4): nối đúng trang cho 26/26 bài mẫu, đăng nhập sai/đúng, gắn 4 trang vào Trợ lý AI, yêu cầu gửi AI có đủ 4 ảnh và lời nhắc SGK. Chưa thử với tài khoản PPCT Hub thật.

## 0f. Cập nhật 2.45 (25/11/2026) – Chế độ giấy: quét bằng điện thoại qua mã QR

- Cài đặt → "4 · Quét thẻ bằng": chọn **📱 Điện thoại** (mặc định) hoặc **💻 Camera máy tính**.
- Điện thoại: máy tính hiện mã QR + mã phòng 6 ký tự. Điện thoại quét mã → mở `quet-the.html` → Mở camera. Điện thoại tự nhận thẻ, gửi số thẻ + chữ về máy tính tức thì; điện thoại hiện câu đang hỏi và các số thẻ chưa nhận.
- Kênh nối: Supabase Realtime Broadcast (dự án `hoc-ma-vui-dev`), chỉ chuyển tiếp, không lưu; không gửi tên học sinh. Tệp: `app/rt-che-do-giay.js`. Mã QR: `app/qr-che-do-giay.js` (qrcode-generator, MIT).
- Máy tính: bảng **⚡ Vừa quét** hiện tên + đáp án từng bạn ngay khi quét (có thể đổi thành chỉ hiện ✓ đến khi chốt); vòng tiến độ số bạn đã giơ thẻ.
- Chốt câu (bấm hoặc hết giờ): hiện ba danh sách **✅ Đúng / ❌ Chưa đúng (kèm chữ đã chọn) / ⏳ Chưa trả lời**. Kết thúc: 🌟 bạn đúng nhiều nhất, danh sách theo từng câu, bảng tổng hợp, tải CSV.
- Kiểm thử: máy chủ Realtime giả lập + 2 trình duyệt (máy tính và điện thoại có camera giả lập): nối qua mã phòng, quét thử ở màn hình cài đặt, nhận đúng 6/6 rồi 7/7 thẻ, danh sách đúng/sai, kết thúc. Chưa thử trên Supabase thật và điện thoại thật.

## 0e. Cập nhật 2.44 (25/11/2026) – Chế độ giấy viết lại

- Hiện lại trò trong Thư viện (2.43). Bấm vào trò là tới màn hình **Cài đặt**: in thẻ, chọn bộ câu hỏi, Luật trận đấu, chọn camera và quét thử. Chỉ khi bấm **▶ Bắt đầu** mới chơi.
- Thẻ mới dùng mã ArUco (thư viện `app/aruco-che-do-giay.js`, chạy offline). A ở cạnh trên, B phải, C dưới, D trái; chữ nào lên trên thì chữ đó đứng thẳng. Số thẻ ở góc trên trái, tên học sinh ở góc dưới trái, không còn đè lên chữ C. Số thẻ gắn cố định với từng học sinh của lớp.
- Camera quét cả lớp cùng lúc (giữ yên khoảng 0,3 giây), học sinh đổi ý thì máy ghi chữ mới cho tới khi chốt. Chọn được camera (webcam, điện thoại làm webcam qua Iriun/DroidCam hay Liên kết với Windows). Có hướng dẫn 📱 ngay trong màn hình cài đặt.
- Không có camera: bấm ô tên học sinh rồi chọn A/B/C/D.
- Kết quả cuối lượt theo từng học sinh, tải được tệp CSV mở bằng Excel; số liệu từng câu ghi vào 📈 Phân tích.
- Tệp: `app/che-do-giay.js` (mới), `app/aruco-che-do-giay.js` (mới), `app/tran-dau.js`, `app/doc-to.js`, `app/ket-qua.js`, `app/uxui-stage5.js`, `app/index.html`, `app/sw.js` (`hmv-ban-chinh-2.44-che-do-giay`).
- Kiểm thử: Chromium với camera giả lập (video có 6–7 thẻ xoay các hướng): nhận đúng 13/13 lượt giơ thẻ; chốt, tự chốt khi hết giờ, tự chuyển câu, nhập tay, tạm dừng, kết thúc sớm, tải CSV, giao diện điện thoại. Chưa thử với webcam thật trong lớp.

## 0d. Cập nhật 2.23 (15/10/2026) – Trợ lý AI · Tạo câu hỏi nhanh: hiện rõ trạng thái đang soạn

- Lỗi: bấm “Tạo câu hỏi” không có trạng thái làm việc rõ ràng, còn khung “3 · Duyệt, lưu và chơi” vẫn hiện thẻ “✅ Đã lưu bộ … vào Kho” của lần trước, dễ hiểu lầm là lần này đã xong.
- Sửa: nút đổi thành “⏳ Đang soạn câu hỏi…” và bị khóa; thông báo tiến trình hiện ngay dưới nút ở khung 1 (có vòng quay); khung 3 hiện “Đang soạn N câu mới…” thay cho thẻ cũ. Thẻ “Đã lưu” chỉ xuất hiện khi lần soạn hiện tại đã xong và đã lưu. Nếu lỗi, khung 3 quay lại nội dung cũ, thông báo lỗi nằm dưới nút.
- Tệp sửa: `app\tro-ly-ai.js` (setBusy, runGenerate, renderDrafts, renderQuick), `app\ban-chinh.css` (.ta-working, .ta-note-busy). Bộ nhớ đệm offline: `hmv-ban-chinh-2.23`.
- Kiểm thử: Chromium, giả lập máy chủ AI (lần 1 nhanh, lần 2 chậm 5 giây). Đã xác nhận: nút và khung 3 hiện trạng thái đang soạn; không còn thẻ cũ; kết quả mới hiện đúng; không có lỗi trang.

## 0. Cập nhật 2.22 (15/10/2026) – Đường đua kiến thức: nhạc nền, tự chấm, cài đặt như các trò khác

- **Tự chấm điểm:** ô mới **Chấm điểm** với hai lựa chọn.
  - **Tự chấm, tự chuyển câu** (mặc định). Đội bấm đáp án, ô đáp án sáng lên một nhịp, rồi app chấm Đúng/Sai, tiến chặng, hiện đáp án đúng và tự sang câu sau. Thời gian chờ lấy theo “Hiện đáp án rồi chuyển câu sau” trong Luật trận đấu.
  - **Giáo viên chấm tay:** giữ nút “✓ Xác nhận đúng / ✗ Xác nhận sai” như cũ.
  - Câu không có đáp án A–D (trả lời ngắn) vẫn do giáo viên chấm.
  - Phím Enter chấm đáp án đang chọn.
- **Nhạc nền:** bản “Giai điệu trống vui nhộn”, chạy offline.
  - Phát khi đang đua, ngưng khi Tạm dừng, tắt khi có đội về đích hoặc về thư viện.
  - Trong màn hình đua có nút “🎵 Nhạc nền: Bật/Tắt”.
- **Phần cài đặt** sắp xếp và cỡ ô như Kéo co, Ai nhanh hơn. Gồm:
  - Số đội, Đường đua, Chủ đề, **Chấm điểm**.
  - Di chuyển, Bước đúng, Trả lời sai, Thứ tự câu hỏi.
  - **Nhạc nền, Âm lượng nhạc nền, Tiếng hiệu ứng, Âm lượng hiệu ứng.**
  - Bật vật phẩm, Chế độ thân thiện.
- **Sửa lỗi:**
  - Các ô Chủ đề, Di chuyển, Bước đúng, Trả lời sai, Thứ tự và biểu tượng đội trước đây không giữ lựa chọn đã lưu. Nay đã giữ đúng.
  - Dòng “Kho hiện có 2 câu” sai, nay đếm theo **Nguồn câu hỏi**.
  - Bỏ danh sách “Câu hỏi sử dụng” trùng với khung Nguồn câu hỏi.
  - Ô “Âm thanh offline” được thay bằng “Tiếng hiệu ứng” (mặc định Bật), áp dụng cho cả tiếng ĐÚNG/SAI và tiếng mừng chiến thắng.
- Tệp sửa: `app\index.html` (khối Đường đua), `app\nhac-nen.js`. Bộ nhớ đệm offline: `hmv-ban-chinh-2.22`.

## 0a. Cập nhật 2.17 (15/10/2026) – Gọi tên vui: Tuỳ chọn học sinh

- **Nơi đặt (bí mật):** bánh răng **⚙** cạnh nút “🧩 Nhiệm vụ bất ngờ” trong Vòng quay kết nối.
  - Bấm bánh răng hiện menu nhỏ gồm **🧩 Cài đặt Nhiệm vụ bất ngờ** và **👥 Tuỳ chọn học sinh**.
  - Hai bánh răng cũ được gom làm một. Bánh răng nhỏ ở dòng “Kho nhiệm vụ · … mục” đã được ẩn.
  - Trang Cài đặt & dữ liệu không còn thẻ Tuỳ chọn học sinh.
- **Hộp tuỳ chọn** gồm:
  - Danh sách học sinh của lớp đang chọn, mỗi bạn một ô tích.
  - Công tắc **Bật tuỳ chọn học sinh**, nút **Chọn tất cả / Bỏ chọn tất cả**, ô tìm tên.
- **Khi bật – chọn ngầm:**
  - Vòng quay **vẫn hiện đủ tên cả lớp**, bộ đếm vẫn tính cả lớp.
  - Bấm QUAY (nút QUAY NGAY, nút QUAY giữa vòng hay QUAY TIẾP) thì kim **luôn dừng ở một bạn đã tích** và chưa tham gia. Bạn nào trong số đó được gọi là ngẫu nhiên.
  - Gọi hết các bạn đã tích thì vòng quay chọn ngẫu nhiên như bình thường.
  - Chỉ thầy cô và app biết; người xem thấy vòng quay bình thường.
  - Chế độ Nhiệm vụ bất ngờ không bị ảnh hưởng.
- **Ngoài menu bánh răng, màn hình vòng quay không có chữ hay dấu hiệu nào** về tuỳ chọn. Lưu xong chỉ báo “✓ Đã lưu”.
- **Tắt tuỳ chọn:** vòng quay gọi lại cả lớp.
- Lựa chọn được lưu riêng cho từng lớp, trên máy đang dùng.
- Tệp mới: `app\chon-hoc-sinh.js`. Bộ nhớ đệm offline: `hmv-ban-chinh-2.21`.

## 0b. Cập nhật 2.16 (15/10/2026) – Giới thiệu dự án, nhóm phát triển

- **Cuối trang chủ** có dòng chân trang: “© 2026 Trường TH Trần Văn Ơn · Nhóm thực hiện: thầy Võ Việt Khái, thầy Lê Thanh Tùng” và nút **ℹ️ Giới thiệu dự án**.
- **Bấm nút** mở khung Giới thiệu. Nhóm phát triển chia theo vai trò:
  - **Chỉ đạo:** Ban Giám hiệu – Trường TH Trần Văn Ơn.
  - **Phối hợp:** Chi đoàn, Công đoàn – Trường TH Trần Văn Ơn.
  - **Thực hiện:** Thầy Võ Việt Khái, thầy Lê Thanh Tùng – Trường TH Trần Văn Ơn.
- Đóng khung bằng nút ×, phím Esc hoặc bấm ra ngoài. Không hiện trong màn hình trò chơi.
- Tệp mới: `app\gioi-thieu.js` (muốn sửa tên, vai trò thì sửa mảng `TEAM` ở đầu tệp). Bộ nhớ đệm offline nâng lên `hmv-ban-chinh-2.17`.

## 0c. Cập nhật 2.15 (15/10/2026) – Luật trận đấu chung, bộ câu hỏi demo, bộ nhiệm vụ cho Vòng quay, cảnh Kéo co mới

Thầy yêu cầu bốn việc:
1. Trong cài đặt của mọi trò chơi: chọn chơi bao nhiêu câu thì kết thúc trận, hoặc chơi bao lâu thì kết thúc; thời gian hiện đáp án; thời gian chuyển câu.
2. Mỗi trò có sẵn một bộ câu hỏi demo, lấy từ Kho, để người dùng ở Ngày hội chơi được ngay.
3. Vòng quay có sẵn một bộ yêu cầu cho “Nhiệm vụ bất ngờ”.
4. Kéo co kiến thức: thay lá cờ trên dây bằng hình hai đội đang kéo co cho hấp dẫn.

### 1. Thẻ “⏱ Luật trận đấu” trong cài đặt mọi trò có câu hỏi
- **Có ở 12 trò:** Kéo co, Ai nhanh hơn, Đường đua, Hộp quà, Lật mảnh ghép, Chinh phục tri thức, Bóng bay, Bình chọn ngón tay, Bàn tay phép thuật, Giơ tay giành quyền, Quiz Nghiêng Đầu, Chế độ giấy.
  - Không có ở Ống kính may mắn, vì trò này chọn học sinh chứ không hỏi câu hỏi.
- **Kết thúc trận** có ba cách:
  - **Theo luật của trò chơi** (mặc định, như cũ). Ví dụ Kéo co: đội kéo đủ số bước thắng.
  - **Khi chơi đủ số câu:** chọn 5–40 câu. Hết số câu thì trận dừng và tính kết quả. Ví dụ màn hình ghi “Đã chơi đủ 5 câu · thắng nhờ dẫn trước”.
  - **Khi hết thời gian trận:** chọn 1–45 phút.
    - Đồng hồ “⏱ Trận còn 4:59” hiện ở đầu màn hình chơi. Đồng hồ dừng khi thầy cô bấm Tạm dừng hoặc rời màn hình trò chơi.
    - Còn 30 giây thì có nhắc. Hết giờ thì trận dừng ngay, đội đang dẫn thắng; bằng điểm thì hòa.
- **Thời gian trả lời mỗi câu:** hết giờ thì tính là chưa trả lời được và hiện đáp án.
  - Mới có ở Chinh phục tri thức, Quiz Nghiêng Đầu, Chế độ giấy (hết giờ thì tự khóa câu).
- **Hiện đáp án rồi chuyển câu sau … giây:**
  - Mới có ở Bóng bay, Bình chọn, Bàn tay phép thuật, Giơ tay giành quyền, Quiz Nghiêng Đầu, Chinh phục tri thức.
  - Hộp quà và Lật mảnh ghép: ô đáp án đã chọn tô xanh/đỏ trong số giây đã chọn rồi mới chấm. Hai trò này không hiện đáp án đúng khi sai, vì hộp/mảnh còn kín có thể được lượt sau chọn lại.
  - Bình chọn và Chế độ giấy: mặc định vẫn là giáo viên bấm chuyển câu. Chọn số giây thì tự chuyển.
- **Trò đã có sẵn ô tương ứng** thì ô cũ được chuyển vào thẻ, không nhân đôi. Ví dụ Kéo co có “Thời gian trả lời” và “Chờ trước khi chuyển câu”; Bóng bay có “Số câu” và “Thời gian mỗi câu”.
- **Đường đua có sửa lỗi:** trước đây chấm xong màn hình dừng ở “Chọn đội và sẵn sàng!” và không có nút đi tiếp. Nay màn hình hiện:
  - Kết quả và đáp án đúng.
  - Nút **Câu tiếp theo →**.
  - Tự chuyển câu sau 3 giây (đổi được trong thẻ).
- Lựa chọn được lưu riêng cho từng trò, trên máy đang dùng.

### 2. Bộ câu hỏi demo tự lấy từ Kho
- **Khi nào trò tự dùng bộ trong Kho:** trò chưa được chọn bộ nào và “Kho hiện tại” có ít hơn 10 câu hợp lệ cho trò đó. Đây là trường hợp máy mới, ví dụ máy ở Ngày hội.
- **Bộ được chọn theo thứ tự:** bộ của thầy cô trong Kho trước, rồi đến các bộ Mẫu 1–7.
  - Trò A–B–C–D dùng **Mẫu 1** (20 câu).
  - Quiz Nghiêng Đầu dùng **Mẫu 2 · Đúng/Sai**.
- **Thẻ ghi rõ:** “Câu hỏi của trận: Mẫu 1 · … · 20 câu dùng được” kèm nhãn **Bộ demo · chơi ngay**. Ô “Nguồn câu hỏi” cũ cũng ghi “Trận sẽ dùng: Mẫu 1…”.
- **Thầy cô đổi được nguồn:**
  - Tự động.
  - Luôn dùng bộ demo.
  - Chỉ dùng câu hỏi của tôi.
- **Máy của thầy** (Kho hiện tại đã có nhiều câu) **giữ nguyên như cũ**, không tự đổi sang bộ demo.
- Lỡ xóa các bộ Mẫu trong Kho thì trò vẫn có bản dự phòng sẵn trong ứng dụng.

### 3. Vòng quay – Bộ nhiệm vụ có sẵn
- **Máy chưa từng dùng Nhiệm vụ bất ngờ** được nạp sẵn bộ **Tổng hợp**: 12 nhiệm vụ, chọn **Nhiệm vụ bất ngờ** là quay được ngay.
  - Máy đã có nhiệm vụ riêng, hoặc thầy cô đã xóa hết, thì không tự nạp lại.
- **Hộp “⚙ Cài đặt Nhiệm vụ bất ngờ”** có thêm khối **📦 Bộ nhiệm vụ có sẵn**. Có 6 bộ, mỗi bộ 12 nhiệm vụ, bấm “Xem” để đọc trước:
  - Tổng hợp.
  - Khởi động vui nhộn (vận động nhẹ).
  - Toán nhanh lớp 4.
  - Tiếng Việt vui.
  - Kết nối – Kĩ năng.
  - Năng khiếu – Tài năng.
- **Bấm một bộ:** các nhiệm vụ được thêm vào Kho. Nhiệm vụ trùng tự bỏ qua, nhiệm vụ cũ giữ nguyên. Bộ nào đã có đủ thì ghi “✓ Đã có trong Kho”.

### 4. Kéo co kiến thức – cảnh hai đội kéo co
- **Thay cho dây và lá cờ ⚑:** một sân cỏ có 6 bạn nhỏ, mỗi đội 3 bạn, đang kéo một sợi dây thật.
  - Áo và băng đô theo màu đội; bảng tên đội dưới chân.
  - Giữa dây có dải đỏ; hai bên có vạch và cờ màu của từng đội.
- **Đang thi đấu:** các bạn gồng người kéo liên tục.
- **Đội trả lời đúng:** cả sợi dây và hai đội trượt mượt về phía đội đó, đội đó giật mạnh một nhịp. Dải đỏ chạm vạch đội nào thì đội đó thắng.
- **Kết thúc trận:**
  - Đội thắng nhảy lên, giơ tay, có cúp 🏆 (pháo giấy như cũ).
  - Đội thua chúi về phía trước.
  - Hòa thì hai đội đứng nghỉ.
- **Kích thước:** cảnh cao tối đa khoảng 1/4 màn hình, nên câu hỏi và đáp án vẫn nằm trong màn hình 1366×768.
- Máy bật “giảm chuyển động” thì cảnh đứng yên.
- Hình vẽ bằng mã trong ứng dụng, chạy offline.

### 5. Tệp
- **Mới:**
  - `app\tran-dau.js`: thẻ Luật trận đấu, đồng hồ trận, bộ câu hỏi demo.
  - `app\nhiem-vu-mau.js`: bộ nhiệm vụ cho Vòng quay.
  - `app\keo-co-canh.js`: cảnh Kéo co.
  - `kiem-thu\t-tran-dau.cjs`, `kiem-thu\t-nhiem-vu.cjs`, `kiem-thu\t-keo-co-canh.cjs`.
- **Thay đổi:**
  - `app\index.html`: Kéo co, Ai nhanh hơn, Đường đua, Hộp quà, Lật mảnh ghép, Chinh phục tri thức, Quiz Nghiêng Đầu, Chế độ giấy gọi Luật trận đấu; Đường đua có màn hình sau khi chấm; Kéo co dùng cảnh mới; nạp ba tệp mới; nhãn.
  - `app\bong-bay.js`, `app\binh-chon.js`, `app\ban-tay-phep-thuat.js`, `app\gio-tay-gianh-quyen.js`: thời gian hiện đáp án và đồng hồ trận.
  - `app\ban-chinh.css`: phần “2.15”.
  - `app\sw.js`: bộ nhớ đệm `hmv-ban-chinh-2.16`.
  - `MO-HOC-MA-VUI.ps1`.
- Bản trước nằm ở `backups\truoc-2.15\`.

### 6. Kiểm thử bản 2.15 – và phần CHƯA kiểm
- **`kiem-thu\t-tran-dau.cjs`: 29/29.** Bài này kiểm:
  - Thẻ có ở 11 trò trên màn hình; ô cũ được chuyển vào thẻ, không nhân đôi.
  - Bộ demo trên máy mới.
  - Kéo co: đủ 5 câu thì dừng; hết thời gian trận thì dừng; tạm dừng thì đồng hồ trận đứng.
  - Ai nhanh hơn 3 câu.
  - Đường đua: hiện đáp án, nút đi tiếp, tự chuyển câu, đủ số câu.
  - Hộp quà: thời gian chờ trước khi chấm, đủ số câu.
  - Lật mảnh ghép: tô đáp án trước khi chấm.
  - Chinh phục tri thức: hết thời gian trả lời.
  - Bóng bay: thời gian hiện đáp án, hết thời gian trận.
  - Chế độ giấy: số câu.
  - Quiz Nghiêng Đầu: thẻ trong hộp thiết lập.
  - Máy đã có 12 câu riêng thì không đổi nguồn.
  - Điện thoại 390 px không tràn.
- **`kiem-thu\t-nhiem-vu.cjs`: 8/8.**
- **`kiem-thu\t-keo-co-canh.cjs`: 7/7.**
- **Chạy lại toàn bộ bài cũ:** **26 bài cũ, 913/913 ĐẠT.** Hai bài cũ được sửa cho hợp với bản mới, không phải do lỗi:
  - `t-quiz.cjs` chọn ô “Số câu mỗi lượt” theo tên ô, vì ô này nay nằm trong thẻ Luật trận đấu.
  - `t-keo-co-canh.cjs` đo vị trí dải đỏ theo tọa độ hình vẽ.
  - Lần chạy đầu, bài `t-full.cjs` phát hiện cảnh Kéo co làm hàng nút tràn khỏi màn hình 1366×768 khi toàn màn hình. Em đã thu cảnh xuống tối đa 1/5 chiều cao màn hình; chạy lại thì đạt.
- **Chưa kiểm:**
  - Trên máy chiếu và điện thoại thật (độ lớn cảnh Kéo co, màu áo đội).
  - Đồng hồ trận trong một tiết thật dài 30–45 phút. Máy thử chỉ tua nhanh đồng hồ để kiểm lúc hết giờ.
  - Trò camera (Bóng bay, Bình chọn, Bàn tay phép thuật, Giơ tay giành quyền, Quiz Nghiêng Đầu) với webcam thật khi bật Luật trận đấu.

## 0-24. Cập nhật 2.14 (14/10/2026) – Giao diện điện thoại thiết kế lại

Thầy gửi ảnh chụp trên iPhone và nhận xét giao diện chưa khoa học:
- Khối menu 9 nút to chiếm hết màn hình đầu tiên.
- Ô chọn năm học, khối, lớp chiếm thêm nửa màn hình.
- Ảnh bìa bị đẩy xuống dưới.

Thầy muốn ảnh bìa nằm trên cùng, và khi bấm vào một chức năng thì chỉ hiện chức năng đó, trò chơi chiếm toàn màn hình.

### 1. Thay đổi trên điện thoại (màn hình rộng ≤ 760 px)
- **Thanh trên mảnh:** logo, chữ **Học mà vui** và lớp đang chọn (ví dụ “Lớp 4.1 · Năm học 2026–2027”).
  - Nút **Lớp ▾** mới mở ô chọn Năm học / Khối / Lớp và nút Lưu dữ liệu.
  - Bấm logo là về Trang chủ.
- **Trang chủ:**
  - **Ảnh bìa nằm trên cùng.**
  - Ba ô lớn “Bắt đầu tiết học” (Vòng quay, Trò chơi học tập, Chia nhóm) xếp thành một hàng 3 ô gọn.
  - Các ô nhỏ được thu gọn chữ.
- **Menu ở đáy màn hình**, dễ chạm bằng ngón cái: **Trang chủ · Trò chơi · Học liệu · Trợ lý AI · Thêm**.
  - Nút **Thêm** mở bảng các mục còn lại: Lớp học, Vòng quay kết nối, Nốt nhạc vui, Thi đua & tổng kết, Cài đặt & dữ liệu.
  - Mục đang mở được tô sáng.
- **Bấm một chức năng:** chỉ chức năng đó hiện, trang tự cuộn về đầu. Không còn thấy ảnh bìa hay nội dung Trang chủ.
- **Khi vào một trò chơi** (kể cả màn hình cài đặt trò):
  - Thanh trên và menu đáy **ẩn hết**, trò chơi chiếm **toàn màn hình**.
  - Các nút công cụ trong trò được thu nhỏ để chừa chỗ cho câu hỏi.
  - Nút **✕** nhỏ ở góc trên bên phải để thoát về Thư viện trò chơi. Nút thoát riêng của từng trò vẫn dùng được.
- **Ẩn trên điện thoại:** nhãn “Build kiểm tra” ở đáy (che nội dung). Thông báo nổi được đẩy lên trên menu đáy.
- **Máy tính và máy chiếu (> 760 px) giữ nguyên giao diện cũ.** Thu nhỏ cửa sổ máy tính dưới 760 px thì chuyển sang giao diện điện thoại.

### 2. Tệp
- **Mới:**
  - `app\dien-thoai.js`: thanh trên, menu đáy, bảng Thêm, chế độ chơi toàn màn hình. Menu đáy bấm lại chính các nút menu cũ nên mọi chức năng vẫn chạy như trước.
  - `kiem-thu\t-dien-thoai.cjs`.
- **Thay đổi:**
  - `app\ban-chinh.css`: phần “BAN-CHINH 2.14”, chỉ áp khi đang ở giao diện điện thoại.
  - `app\index.html`: nạp tệp mới, nhãn.
  - `app\sw.js`: bộ nhớ đệm `hmv-ban-chinh-2.14`.
  - `MO-HOC-MA-VUI.ps1`.
  - `kiem-thu\t-ten-ung-dung.cjs`: trên điện thoại khối logo cột trái ẩn đi.
- **Bản 2.13 và 2.14 được đưa vào máy cùng lúc.** Bản trước (2.12) nằm ở `backups\truoc-2.14\`.

### 3. Kiểm thử bản 2.14 – và phần CHƯA kiểm
- **`kiem-thu\t-dien-thoai.cjs`: 14/14**, trên iPhone 390×844 và Android 412×915 **giả lập**. Bài này kiểm:
  - Khối menu to đã ẩn, ảnh bìa nằm ngay dưới thanh trên, menu đáy đủ 5 nút và cố định ở đáy.
  - Không tràn ngang.
  - Chuyển mục chỉ hiện mục đó và tự cuộn lên đầu.
  - Bảng Thêm; nút Lớp mở và đóng.
  - Vào Kéo co, Ai nhanh hơn, Chinh phục tri thức, Hộp quà, Đường đua, Bóng bay: toàn màn hình, ✕ thoát về Thư viện.
  - Máy tính 1366×768 giữ nguyên; đổi cỡ cửa sổ thì chuyển đúng giao diện.
- **Chạy lại toàn bộ bài cũ:** Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66, Bố cục 22/22, Tự chấm/tự đếm 18/18, Tiếng đúng/sai 26/26, Web 16/16, Hai trò camera mới 39/39, Khóa AI trên web 20/20, Tiếng đúng/sai khi tự đọc 9/9, Cài ứng dụng 16/16, Màu giao diện 10/10, Trang cài mã QR 14/14 – tất cả đạt.
- **Chưa kiểm:**
  - Trên iPhone và Android thật. Cần xem nút ✕ có che nút nào của trò ở góc phải không.
  - Màn hình xoay ngang.
  - Từng trò dùng camera đặt trên điện thoại.

## 0-23. Cập nhật 2.13 (14/10/2026) – Cài lên điện thoại bằng mã QR

Thầy hỏi có cách nào để người dùng iPhone quét mã hay bấm link là cài được ứng dụng.

**Giới hạn của Apple:** trên iPhone, không trang web nào tự cài được. Người dùng bắt buộc phải tự chạm **Chia sẻ → Thêm vào MH chính**. Muốn một chạm là cài thì phải đưa ứng dụng lên App Store (tài khoản nhà phát triển Apple, có phí hằng năm, chờ duyệt). Bản này làm cho các bước đó dễ nhất có thể.

### 1. Trang cài `giao-vien-chu-nhiem.vercel.app/cai-dat.html` (đích của mã QR)
Trang tự nhận ra người dùng đang mở bằng gì và chỉ hiện đúng các bước cần làm:
- **iPhone (Safari):** 3 bước có hình minh họa. Một **mũi tên nhấp nháy ở đáy màn hình** chỉ vào nút **Chia sẻ**. Nếu thanh dưới chỉ có nút •••, trang nhắc bấm ••• trước.
- **iPad:** mũi tên chuyển lên góc trên bên phải, vì nút Chia sẻ của iPad nằm ở đó.
- **Mở trong Zalo / Facebook / Messenger / Instagram / TikTok** (trường hợp hay gặp nhất khi gửi link qua Zalo):
  - Trang báo rõ trình duyệt bên trong ứng dụng **không cài được**, rồi hướng dẫn bấm ••• → **Mở bằng trình duyệt**.
  - Có nút **Mở bằng Safari** trên iPhone, hoặc **Mở bằng Chrome** trên Android.
  - Có nút **Sao chép link** để dán sang Safari hay Chrome.
- **Chrome / Edge trên iPhone:** nút Chia sẻ ở cuối ô địa chỉ → Thêm vào MH chính.
- **Android (Chrome):** nút lớn **📲 Cài HỌC MÀ VUI**, bấm một lần là hiện hộp cài. Nếu Chrome chưa sẵn sàng, trang hướng dẫn ⋮ → Cài đặt ứng dụng.
- **Samsung Internet:** hướng dẫn ≡ → Thêm trang vào → Màn hình chính.
- **Máy tính:** hướng dẫn Chrome/Edge, kèm mã QR để chuyển sang điện thoại.
- **Đã cài:** báo “đã được cài” và có nút mở.

### 2. Mã QR và áp phích A4
- **Mã QR** dẫn tới trang cài. Mã đã được kiểm bằng một bộ giải mã độc lập: đọc ra đúng link và mã sửa lỗi hợp lệ (mức M, vẫn đọc được khi in mờ hoặc bị che một phần nhỏ).
- **Áp phích A4** `assets\ap-phich-cai-dat.png` (in ở 300 dpi):
  - Logo ThayKhaiEdu, mã QR lớn.
  - 3 bước cho iPhone/iPad và 3 bước cho Android.
  - Dòng nhắc cho người mở link từ Zalo hoặc Facebook.
- **Trong ứng dụng**, thẻ **Cài HỌC MÀ VUI như một ứng dụng** ở mục **Cài đặt & dữ liệu** nay có:
  - Mã QR.
  - Nút **Mở trang cài**.
  - Nút **🖨 Tải áp phích A4**.
  - Nút **📋 Sao chép link** để dán vào Zalo gửi đồng nghiệp hay phụ huynh.

### 3. Tệp
- **Mới:**
  - `app\cai-dat.html`
  - `app\assets\qr-cai-dat.svg`
  - `app\assets\ap-phich-cai-dat.png`
  - `kiem-thu\t-cai-dat.cjs`
  - `kiem-thu\giai-ma-qr.py`: bộ giải mã QR dùng để kiểm.
- **Thay đổi:**
  - `app\cai-ung-dung.js`: khối mã QR trong Cài đặt.
  - `app\ban-chinh.css`.
  - `app\sw.js`: bộ nhớ đệm `hmv-ban-chinh-2.13` gồm trang cài và mã QR.
  - `app\index.html`: nhãn.
  - `MO-HOC-MA-VUI.ps1`.
- Bản 2.13 được đưa vào máy cùng bản 2.14; bản trước nằm ở `backups\truoc-2.14\`.

### 4. Kiểm thử bản 2.13 – và phần CHƯA kiểm
- **`kiem-thu\t-cai-dat.cjs`: 14/14.** Thiết bị được **giả lập** bằng cách đổi tên trình duyệt; bài này kiểm:
  - iPhone Safari (mũi tên ở đáy), iPad (mũi tên ở góc trên).
  - Zalo trên iPhone, Facebook trên Android: nút mở trình duyệt ngoài, sao chép đúng link.
  - Chrome iPhone, Android (nút cài, hộp cài mở đúng một lần), Samsung, máy tính, trạng thái đã cài.
  - Mã QR trên trang và trên áp phích đều giải ra đúng link; áp phích đúng khổ A4.
  - Chromium xác nhận trang cài đủ điều kiện cài.
  - Thẻ trong Cài đặt có đủ nút, Sao chép link chép đúng link.
- **Chạy lại toàn bộ bài cũ:** Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66, Bố cục 22/22, Tự chấm/tự đếm 18/18, Tiếng đúng/sai 26/26, Web 16/16, Hai trò camera mới 39/39, Khóa AI trên web 20/20, Tiếng đúng/sai khi tự đọc 9/9, Cài ứng dụng 16/16, Màu giao diện 10/10 – tất cả đạt.
- **Chưa kiểm (cần thầy thử trên máy thật):**
  - iPhone thật: quét mã bằng Camera, làm theo mũi tên, Thêm vào MH chính.
  - Nút **Mở bằng Safari** khi đang trong Zalo. Nút này dùng một lệnh của iOS 17 trở lên, và một số ứng dụng có thể chặn lệnh đó. Nếu không mở được, người dùng bấm **Sao chép link**.
  - Nút **Mở bằng Chrome** trong Facebook trên Android thật.
  - In áp phích ra giấy rồi quét.

## 0-22. Cập nhật 2.12 (14/10/2026) – Bộ chỉnh màu giao diện; thẻ menu “Trò chơi”

### 1. Bộ chỉnh màu giao diện
- **Chỗ chỉnh:** **Cài đặt & dữ liệu** → thẻ **🎨 Màu giao diện**.
- **Màu có sẵn (8 bảng):** **Tím (mặc định)**, Xanh dương, Xanh ngọc, Xanh lá, Cam, Hồng, Đỏ, Xám xanh.
- **Màu riêng…:** chọn một màu bất kỳ, ứng dụng tự tạo cả bộ màu từ màu đó.
- **Phần đổi màu:** nền ứng dụng, thanh menu bên trái (thẻ thường và thẻ đang chọn), khung chào Trang chủ, nút chính, nút phụ, nút “Cài ứng dụng”, và màu thanh tiêu đề khi ứng dụng đã cài.
- **Phần giữ nguyên:** **màn hình từng trò chơi** giữ màu riêng để học sinh dễ nhận ra trò. Các biểu tượng nhiều màu trong menu cũng giữ nguyên.
- **Màu chữ:** ứng dụng tự chỉnh độ đậm để chữ trên thẻ menu và nút luôn đọc rõ (độ tương phản ≥ 4,5 : 1). Ví dụ: màu xanh lá, xanh ngọc vốn sáng nên được làm tối hơn một chút.
- **Lưu ở đâu:** màu chỉ lưu trên máy (trình duyệt) này. Tải lại trang hay mở ứng dụng đã cài vẫn giữ màu.
- **Trở lại mặc định:** chọn lại **Tím (mặc định)** là về đúng giao diện gốc.

### 2. Đổi tên thẻ menu
- Thẻ **“Hoạt động”** ở thanh menu bên trái nay là **“🎮 Trò chơi”**. Bấm vào vẫn mở Thư viện trò chơi như trước.

### 3. Tệp
- **Mới:**
  - `app\mau-giao-dien.js`: nạp trong `<head>` để áp màu trước khi trang hiện, không nháy màu cũ.
  - `kiem-thu\t-mau.cjs`.
- **Thay đổi:**
  - `app\index.html`: tên thẻ menu, nạp tệp mới, nhãn.
  - `app\ban-chinh.css`.
  - `app\sw.js`: bộ nhớ đệm `hmv-ban-chinh-2.12`.
  - `app\bong-bay.js`, `app\toan-man-hinh.js`: chỉ sửa chú thích.
  - `MO-HOC-MA-VUI.ps1`.
  - `kiem-thu\t-balloon.cjs`: bấm thẻ menu theo tên mới.
- **Bản 2.11 và 2.12 được đưa vào máy cùng lúc.** Bản trước (2.10) nằm ở `backups\truoc-2.12\`.

### 4. Kiểm thử bản 2.12 – và phần CHƯA kiểm
- **`kiem-thu\t-mau.cjs`: 10/10.** Bài này đo màu thật trình duyệt vẽ ra và kiểm:
  - Tên thẻ menu mới.
  - Mặc định không đổi gì.
  - Thẻ chọn màu có đủ 8 màu và ô Màu riêng.
  - Chọn Xanh dương thì nền, menu, khung chào, thanh tiêu đề đều đổi.
  - Màu được giữ sau khi tải lại trang.
  - Màu riêng hoạt động.
  - Độ tương phản chữ đạt ở cả 8 bảng màu.
  - Trở lại Tím đúng giao diện gốc.
  - Điện thoại không bị tràn ngang.
- **Chạy lại toàn bộ bài cũ:** Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66, Bố cục 22/22, Tự chấm/tự đếm 18/18, Tiếng đúng/sai 26/26, Web 16/16, Hai trò camera mới 39/39, Khóa AI trên web 20/20, Tiếng đúng/sai khi tự đọc 9/9, Cài ứng dụng 16/16 – tất cả đạt.
- **Chưa kiểm:** nhìn màu bằng mắt trên máy chiếu của lớp. Màu trên máy chiếu thường nhạt hơn màn hình.

## 0-21. Cập nhật 2.11 (14/10/2026) – Cài HỌC MÀ VUI như một ứng dụng

Thầy yêu cầu có chức năng tải ứng dụng về, giống biểu tượng “Cài đặt” (màn hình có mũi tên) trên thanh địa chỉ Chrome.

### 1. Người dùng thấy gì
- **Trên thanh địa chỉ** của Chrome / Edge (máy tính, Android) nay hiện biểu tượng **Cài đặt ứng dụng**. Trước đây không hiện vì trang chưa khai báo thông tin ứng dụng.
- **Thanh trên cùng của ứng dụng** có nút **📲 Cài ứng dụng**. Nút chỉ hiện khi trình duyệt cho phép cài và máy chưa cài.
- **Cài đặt & dữ liệu** có thẻ **“Cài HỌC MÀ VUI như một ứng dụng”**. Nội dung thẻ thay đổi theo máy:
  - **Chrome / Edge trên máy tính:** nút **Cài ứng dụng**. Nếu trình duyệt chưa sẵn sàng thì thẻ hướng dẫn bấm biểu tượng trên thanh địa chỉ, hoặc mở menu ⋮ → **Truyền, lưu và chia sẻ** → **Cài đặt trang dưới dạng ứng dụng**.
  - **Điện thoại Android:** mở menu ⋮ → **Cài đặt ứng dụng / Thêm vào màn hình chính**.
  - **iPhone / iPad:** không có nút cài tự động. Thẻ hướng dẫn: Safari → nút **Chia sẻ** → **Thêm vào MH chính**.
  - **Firefox, Safari trên máy Mac:** không hỗ trợ cài. Thẻ gợi ý mở bằng Chrome hoặc Edge.
  - **Khi đang mở từ biểu tượng đã cài:** thẻ báo “đang dùng ở dạng ứng dụng”.
- **Sau khi cài:**
  - HỌC MÀ VUI có biểu tượng (logo ThayKhaiEdu) trên màn hình nền, menu Start hoặc màn hình chính điện thoại.
  - Ứng dụng mở trong cửa sổ riêng, không có thanh địa chỉ, nên rộng hơn khi chiếu lên bảng.
  - Mở được cả khi mất mạng.
- **Dữ liệu không đổi:** ứng dụng đã cài dùng chung dữ liệu với trang web cùng địa chỉ trên cùng trình duyệt.
- **Bản trên máy thầy (127.0.0.1:8780)** cũng cài được, nhưng ứng dụng đó chỉ mở được khi máy chủ nội bộ đang chạy (`MO-HOC-MA-VUI.cmd`). Người khác nên cài từ **giao-vien-chu-nhiem.vercel.app**.

### 2. Tệp
- **Mới:**
  - `app\manifest.webmanifest`: tên “HỌC MÀ VUI – Lớp học thông minh”, tên ngắn “Học mà vui”, màu tím của ứng dụng.
  - `app\cai-ung-dung.js`
  - `app\assets\icons\`: 5 biểu tượng cắt từ logo ThayKhaiEdu, kích thước 192, 512, 512 dạng maskable, 180 cho iPhone, 48.
  - `kiem-thu\t-cai-app.cjs`
- **Thay đổi:**
  - `app\index.html`: khai báo manifest và biểu tượng, nạp `cai-ung-dung.js`, nhãn.
  - `app\ban-chinh.css`: thẻ cài; thêm một cột trên thanh trên cho nút cài.
  - `app\sw.js`: bộ nhớ đệm `hmv-ban-chinh-2.11` gồm cả manifest và biểu tượng.
  - `MO-HOC-MA-VUI.ps1`.
- Sửa thêm: khi có bản cập nhật, hộp “Đã có bản cập nhật. Nhấn OK để tải lại” đôi khi hỏi hai lần (máy tải lại trước khi bản mới kịp nhận quyền). Nay máy chờ bản mới sẵn sàng rồi mới tải lại (`app\index.html`).
- Bản 2.11 được đưa vào máy cùng bản 2.12; bản trước nằm ở `backups\truoc-2.12\`.

### 3. Kiểm thử bản 2.11 – và phần CHƯA kiểm
- **`kiem-thu\t-cai-app.cjs`: 16/16.**
  - Chromium xác nhận trang **đủ điều kiện cài**, không có lỗi; đọc manifest không lỗi.
  - Kiểm tra tệp biểu tượng và bộ nhớ ngoại tuyến.
  - Nút cài: hiện khi trình duyệt cho phép; bấm thì mở hộp thoại cài đúng một lần; cài xong thì nút ẩn; bấm Hủy thì không lỗi.
  - Hướng dẫn hiện đúng cho iPhone, Android, Firefox; trạng thái “đang chạy như ứng dụng” hiển thị đúng.
  - Bố cục ở 1366 px và trên điện thoại.
- **Chạy lại toàn bộ bài cũ:** Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66, Bố cục 22/22, Tự chấm/tự đếm 18/18, Tiếng đúng/sai 26/26, Web 16/16 (chạy 4 lần liền đều đạt), Hai trò camera mới 39/39, Khóa AI trên web 20/20, Tiếng đúng/sai khi tự đọc 9/9 – tất cả đạt.
- **Chưa kiểm:**
  - Hộp thoại cài **thật** của Chrome / Edge, và biểu tượng thật trên màn hình nền. Trình duyệt thử không có giao diện nên chỉ giả lập được sự kiện cài.
  - iPhone thật.

## 0-20. Cập nhật 2.10 (12/10/2026) – Khóa AI riêng cho người dùng bản web; tiếng đúng/sai không còn bị giọng đọc cắt

### 1. Mỗi người dùng bản web tự dán khóa Gemini của mình
- **Ai dùng được:** người mở `giao-vien-chu-nhiem.vercel.app`.
- **Cách bật:**
  1. Vào **Trợ lý AI → ⚙️ Kết nối AI**.
  2. Dán khóa Gemini lấy từ tài khoản Google của chính họ (aistudio.google.com → Get API key).
  3. Bấm **Lưu khóa**, rồi bấm **Kiểm tra kết nối**.
- **Phần AI chạy được trên web:** Tạo câu hỏi nhanh, AI rà soát, Trợ lý Sư phạm, Phân tích, giọng đọc Gemini.
- **Khóa nằm ở đâu:**
  - Khóa chỉ lưu **trong trình duyệt của người đó**.
  - Trình duyệt gửi yêu cầu **thẳng tới Google** (`generativelanguage.googleapis.com`). Khóa nằm trong tiêu đề yêu cầu, không nằm trong địa chỉ.
  - Khóa **không** gửi về trang web (Vercel), GitHub hay máy của thầy. Lượt dùng AI tính vào khóa của người đó.
  - Máy hay trình duyệt khác không thấy khóa này.
- **Ô “Ghi nhớ khóa trên trình duyệt này”:** bỏ chọn thì đóng trình duyệt là khóa tự xóa. Nên bỏ chọn khi dùng **máy dùng chung** (phòng máy, máy mượn), hoặc bấm **Xóa khóa** khi dùng xong.
- **Ô “Tên mô hình”:** không bắt buộc. Chỉ cần điền khi Google đổi tên mô hình.
- **Tên học sinh vẫn được che như bản trên máy:** họ tên trong danh sách lớp được thay bằng [HS1], [HS2]… trước khi gửi.
- **Bản cài trên máy thầy (cổng 8780) không đổi:** vẫn dùng tệp `CAI-DAT-AI\khoa-gemini.txt` và máy chủ nội bộ, không dùng khóa lưu trong trình duyệt.
- **Lưu ý:** khóa lưu trong trình duyệt thì bất kỳ ai dùng chung trình duyệt đó đều đọc được. Vì vậy:
  - Mỗi người chỉ dán khóa của mình.
  - Không dán khóa vào máy của người khác.

### 2. Tiếng ĐÚNG/SAI bị mất ở một số trò – nguyên nhân và cách sửa
- **Cách rà soát:** đã chạy từng trò, chấm cả câu đúng lẫn câu sai, và đo tiếng mp3 thực sự phát được bao lâu. Các trò được rà: Kéo co, Ai nhanh hơn, Đường đua, Hộp quà, Chinh phục tri thức, Quiz Nghiêng Đầu, Bóng bay, Bình chọn (camera và nhập tay), Bàn tay phép thuật, Giơ tay giành quyền.
- **Khi “Tự đọc câu hỏi” TẮT:** mọi trò đều phát trọn tiếng (~2,4 giây).
- **Khi “Tự đọc câu hỏi” BẬT:** máy bắt đầu đọc câu mới chỉ 0,7 giây sau khi câu mới hiện ra, và tiếng đúng/sai bị cắt ngay lúc đó.
  - Ở **Đường đua** và **Quiz Nghiêng Đầu**, học sinh chỉ nghe được chưa tới 1 giây đầu, gần như không nghe thấy.
  - **Bóng bay** cũng có lúc bị cắt.
- **Đã sửa (`app\doc-to.js`):**
  - Khi đang tự đọc, nếu tiếng đúng/sai còn ngân thì máy **chờ tiếng dứt** (tối đa khoảng 3 giây) rồi mới đọc câu mới.
  - Trong lúc chờ, đồng hồ trò chơi vẫn được giữ, học sinh không mất giờ.
  - Nếu thầy cô **tự bấm nút loa** khi tiếng còn ngân thì máy vẫn đọc ngay như trước.
- **Những trường hợp vẫn không có tiếng – đây là thiết kế, không phải lỗi:**
  - Nút **“🔊 Tiếng: Tắt”** của Kéo co, Ai nhanh hơn, hoặc “Âm thanh: Tắt” của Bóng bay. Nếu thầy thấy một trò im lặng, hãy kiểm tra nút này trước.
  - Bình chọn kiểu **Hỏi nhanh** (khảo sát ý kiến, không có đáp án đúng).
  - Lúc học sinh mới bấm chọn phương án ở Đường đua (tiếng vang khi thầy cô bấm “Xác nhận đúng/sai”).
  - Ở Hộp quà và Chinh phục tri thức, tiếng vang lúc **công bố** đáp án, chậm khoảng 1–1,5 giây sau khi bấm.

### 3. Tệp
- **Mới:**
  - `app\ai-tren-web.js`
  - `kiem-thu\t-khoa-web.cjs`
  - `kiem-thu\t-dung-sai-doc.cjs`
- **Thay đổi:**
  - `app\tro-ly-ai.js`: Kết nối AI trên web.
  - `app\doc-to.js`: chờ tiếng đúng/sai, giọng AI trên web.
  - `app\ban-chinh.css`.
  - `app\index.html`: nạp tệp mới, nhãn.
  - `app\sw.js`: bộ nhớ đệm `hmv-ban-chinh-2.10`.
  - `MO-HOC-MA-VUI.ps1`.
  - `kiem-thu\t-web.cjs`: trên web nay có ô dán khóa riêng.
  - Các bài kiểm thử cũ: đổi nhãn sang 2.10.
- Bản trước nằm ở `backups\truoc-2.10\`.

### 4. Kiểm thử bản 2.10 – và phần CHƯA kiểm
- **`kiem-thu\t-khoa-web.cjs`: 20/20.** Trang web giả lập, Google Gemini giả: yêu cầu tới Google bị chặn lại trong trình duyệt thử, không gọi Google thật. Bài này kiểm:
  - Lưu khóa và kiểm tra kết nối; khóa nằm trong tiêu đề, không nằm trong địa chỉ.
  - Tạo câu hỏi; tên học sinh được che; giọng AI.
  - Không yêu cầu nào về trang web chứa khóa.
  - Đổi mô hình; khóa sai; tùy chọn ghi nhớ hoặc giữ tạm; đóng trình duyệt thì khóa tạm mất.
  - Người dùng thứ hai không dùng được khóa của người thứ nhất; nút Xóa khóa; hết lượt (429).
  - Bản trên máy thầy không đổi.
- **`kiem-thu\t-dung-sai-doc.cjs`: 9/9.** Tự đọc BẬT thì tiếng đúng/sai phát trọn ở Đường đua, Nghiêng Đầu, Bóng bay, Kéo co, Ai nhanh hơn, Hộp quà, Chinh phục tri thức, Bàn tay phép thuật. Máy đọc câu mới sau khi tiếng dứt; đồng hồ được giữ. Cùng bài này chạy trên bản 2.9 thì trượt 4 phép thử.
- **Chạy lại toàn bộ bài cũ trên bản 2.10:** Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66, Bố cục 22/22, Tự chấm/tự đếm 18/18, Tiếng đúng/sai 26/26, Web 16/16, Hai trò camera mới 39/39 – tất cả đạt.
- **Chưa kiểm:**
  - **Google Gemini thật** với khóa thật trên trang Vercel. Máy thử không được gọi Google. Đây là phần cần thầy thử đầu tiên: dán khóa, bấm “Kiểm tra kết nối”.
  - Loa thật trên máy thầy.

## 0-19. Cập nhật 2.9 (12/10/2026) – Hai trò chơi camera mới: Bàn tay phép thuật, Giơ tay giành quyền

Thầy yêu cầu viết thêm hai trò chơi số 1 và số 2 trong danh sách gợi ý. Cả hai nằm trong **Thư viện trò chơi** (có nhãn “Mới”). Trang chủ giữ nguyên như bản 2.8, vì thêm một hàng nữa thì trang chủ tràn khỏi màn hình 1774×934.

### 1. Bàn tay phép thuật (phân loại thẻ bằng tay)
- Màn hình có 2–4 ô nhóm ở dưới và một thẻ ở giữa. Học sinh đứng trước camera, **chụm ngón cái với ngón trỏ** để cầm thẻ, kéo tới ô đúng rồi **mở tay** để thả.
- Thả đúng được 10 điểm. Nếu lần đầu sai, lần sau đúng thì được 5 điểm. Sai 2 lần thì máy chỉ ô đúng.
- **Bộ phân loại có sẵn:** Từ loại (danh từ / động từ / tính từ), Góc (nhọn / vuông / tù / bẹt), Phân số (bé hơn / bằng / lớn hơn 1), Vật dẫn nhiệt tốt / kém.
- **Bộ thầy cô tự gõ:** mỗi dòng có dạng `Tên nhóm: mục 1, mục 2, …`, gõ từ 2 đến 4 dòng.
- **Câu Đúng/Sai trong Kho câu hỏi:** thẻ là câu hỏi, hai ô là ĐÚNG và SAI. Từ Kho cũng mở được bằng nút “Chơi ngay”.
- **Cài đặt:**
  - Cách chơi: cả lớp chung điểm, hoặc hai đội luân phiên.
  - Số thẻ.
  - Cách cầm thẻ: chụm ngón, hoặc giữ ngón trỏ yên trên thẻ hay trên ô (cho bạn khó chụm).
  - Thời gian mỗi thẻ.
  - Điều khiển: camera hoặc chuột.
  - Tiếng hiệu ứng.
- **Không có camera vẫn chơi được:** kéo thẻ bằng chuột hoặc bảng tương tác, hay bấm phím 1–4 để chọn ô.
- Có tiếng đúng/sai và nhạc nền. Kết thúc có tiếng mừng và bảng liệt kê thẻ theo từng nhóm. Kết quả được ghi vào Phân tích sau trò chơi.

### 2. Giơ tay giành quyền (camera xem đội nào giơ tay trước)
- Khung camera chia thành 2–4 vùng màu, mỗi vùng là một đội. **Mỗi đội cử một bạn đứng vào vùng của đội mình.**
- Máy đọc câu hỏi rồi đếm 3-2-1 và hô “GIƠ TAY!”. Đội đầu tiên **giơ thẳng tay lên cao hơn đầu** và giữ tay một chút thì giành quyền trả lời.
- Giơ tay trước hiệu lệnh thì đội đó mất lượt ở câu ấy. Có thể tắt luật này.
- **Cách chấm:**
  - Câu có lựa chọn A–D: thầy cô bấm đáp án đội nói, hoặc phím A–F.
  - Câu Đúng/Sai: bấm Y hoặc N.
  - Câu tự luận: bấm ✓ hoặc ✗.
- Trả lời sai thì các đội khác được giành quyền lại; cũng có thể chọn công bố đáp án luôn.
- **Cài đặt:**
  - Số đội và tên đội.
  - Số câu.
  - Thời gian trả lời.
  - Thời gian chờ giơ tay.
  - Xử lý khi trả lời sai.
  - Phạt giơ tay sớm.
  - Sau khi đọc xong: tự đếm, hoặc chờ thầy cô bấm.
  - Điều khiển: camera, hoặc thầy cô bấm ô của đội.
  - Giữ tay bao lâu thì tính: 0,2 / 0,3 / 0,5 giây.
  - Tiếng hiệu ứng.
- Câu hỏi lấy từ Kho câu hỏi, giống các trò khác. Có đọc to, tiếng đúng/sai, nhạc nền, bảng xếp hạng cuối trận và tiếng mừng cho đội thắng. Kết quả được ghi vào Phân tích.

### 3. Tệp
- **Mới:**
  - `app\ban-tay-phep-thuat.js`
  - `app\gio-tay-gianh-quyen.js`
  - `kiem-thu\t-tro-moi.cjs`
  - `kiem-thu\fake-hands2.mjs`
- **Thay đổi:**
  - `app\index.html`: thêm vào thư viện, nhãn mới.
  - `app\ban-chinh.css`: giao diện.
  - `app\kho-cau-hoi.js`, `app\question-quick-stage6.js`: nút Chơi ngay.
  - `app\ket-qua.js`: tên trò trong Phân tích.
  - `app\doc-to.js`: đọc to.
  - `app\nhac-nen.js`: nhạc nền.
  - `app\sw.js`: bộ nhớ đệm `hmv-ban-chinh-2.9`.
  - `MO-HOC-MA-VUI.ps1`: nhãn mới.
- Bản trước nằm ở `backups\truoc-2.9\`.

### 4. Kiểm thử bản 2.9 – và phần CHƯA kiểm
- **`kiem-thu\t-tro-moi.cjs`: 39/39.** Bài này dùng **camera và bàn tay giả lập** (máy thử đưa vào tọa độ ngón tay) để kiểm:
  - Cầm, thả, chấm điểm, chụm ngón và giữ yên.
  - Hai đội luân phiên.
  - Bộ tự gõ và câu Đúng/Sai từ Kho.
  - Đội giơ tay trước giành quyền, giơ sớm bị phạt, trả lời sai thì đội khác giành quyền.
  - Đọc to xong mới đếm, tiếng đúng/sai, nhạc nền.
  - Nút Chơi ngay từ Kho và bố cục ở các màn hình 1280–1774.
- **Chạy lại toàn bộ bài cũ: tất cả đạt.** Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66, Bố cục 22/22, Tự chấm/tự đếm 18/18, Tiếng đúng/sai 26/26, Web 16/16.
- **Chưa kiểm:**
  - Webcam thật và bàn tay thật của học sinh.
  - Chụm ngón có nhận ra chắc chắn khi học sinh đứng xa 1,5–2 m hay không.
  - Camera có tách đúng 3–4 bạn đứng cạnh nhau hay không.
  - Ánh sáng lớp học.
- **Đề nghị thầy thử trước:**
  - Mỗi trò chơi 2–3 lượt với 1–2 học sinh.
  - Nếu chụm ngón khó nhận, chọn cách cầm “giữ ngón trỏ yên”.
  - Nếu giơ tay nhận nhầm, chọn giữ tay 0,5 giây, hoặc chuyển sang “thầy cô bấm ô của đội”.

## 0-18. Cập nhật 2.8 (22 giờ ngày 11/10/2026) – Chuẩn bị đưa lên GitHub và Vercel

Thầy yêu cầu lưu bản chính lên GitHub (`khaicdv4-svg/giao-vien-chu-nhiem`, nhánh `main`) và để Vercel (`giao-vien-chu-nhiem.vercel.app`) lấy bản mới từ đó.

### 1. Bản trên web khác bản trên máy ở đâu
- Vercel chỉ phát các tệp trong `app\`. **Không có máy chủ nội bộ** (`server.cjs`, `ai-server.cjs`) nên trên web **không có AI Gemini**: không tạo câu hỏi bằng AI, không rà soát, không Trợ lý Sư phạm, không giọng đọc Gemini. Các phần đó chỉ có ở bản mở bằng `MO-HOC-MA-VUI.cmd` trên máy.
- Mọi phần khác chạy trên web: trò chơi, Kho câu hỏi và 7 bộ mẫu, camera (Bình chọn ngón tay, Bóng bay, Nghiêng Đầu – bộ nhận diện tải từ máy chủ chính thức của MediaPipe nên lần đầu cần mạng), âm thanh, Phân tích sau trò chơi, sao lưu. Đọc to câu hỏi dùng được nếu máy người xem có giọng tiếng Việt.
- Dữ liệu (học sinh, câu hỏi, điểm) vẫn chỉ nằm trong trình duyệt của từng máy; không có gì được gửi lên GitHub hay Vercel.

### 2. Thay đổi trong ứng dụng
- Khi ứng dụng mở từ địa chỉ web (không phải `localhost`/`127.0.0.1`) và không có máy chủ AI: mục Trợ lý AI ghi rõ **“Bản trên web chưa có AI Gemini… chỉ chạy ở bản cài trên máy tính”** thay cho lời nhắc “khởi động lại máy chủ”.
- Trên web **không hiện ô dán khóa Gemini** (không mời ai dán khóa vào một trang công khai). Cách soạn câu hỏi bằng dán ChatGPT vẫn còn.
- Bản trên máy thầy (cổng 8780) không đổi cách hoạt động.

### 3. Những gì đưa lên GitHub – và không đưa
- Đưa lên: thư mục `HOC-MA-VUI-BAN-CHINH\` gồm `app\`, `server.cjs`, `ai-server.cjs`, các tệp `.cmd`/`.ps1`, `DOC-TRUOC.md`, `SHA256SUMS.txt`, các bài kiểm thử trong `kiem-thu\`; ở gốc kho thêm `.gitignore`, `vercel.json` và một đoạn trong `README.md`.
- **Không đưa lên** (đã ghi trong `.gitignore`): `CAI-DAT-AI\` (khóa Gemini), `runtime\` (node.exe), `backups\`, nhật ký máy chủ, bộ nhận diện camera đã tải về (`app\vendor\`), các gói thử cũ, tệp `.zip`.
- Kho GitHub này **công khai**: ai cũng xem được mã nguồn và các tệp âm thanh, hình ảnh trong gói.
- Bản cũ “GIÁO VIÊN CHỦ NHIỆM V1.0” ở gốc kho được giữ nguyên; trang Netlify cũ (nếu còn nối) vẫn chạy bản cũ đó.

### 4. Địa chỉ Vercel đổi từ bản cũ sang bản mới
- `giao-vien-chu-nhiem.vercel.app` trước đây chạy bản cũ. Sau khi đẩy lên, cùng địa chỉ đó chạy HỌC MÀ VUI. Ai đã dùng trang cũ trên máy nào thì dữ liệu trong trình duyệt của máy đó được bản mới đọc tiếp.
- Đã thử trên máy chủ giả lập: lưu học sinh, điểm thi đua, câu hỏi ở bản cũ rồi đổi sang bản mới ở cùng địa chỉ → còn nguyên, không khóa dữ liệu nào bị xóa, mở lại lần đầu đã thấy bản mới.

### Tệp
- Thay đổi: `app\tro-ly-ai.js`, `app\doc-to.js` (lời báo trên web), `app\index.html` và `MO-HOC-MA-VUI.ps1` (nhãn), `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-2.8`). Mới: `kiem-thu\t-web.cjs`, `kiem-thu\static.cjs`. Bản trước nằm ở `backups\truoc-2.8\`.

### Kiểm thử bản 2.8 – và phần CHƯA kiểm
- `kiem-thu\t-web.cjs`: 16/16 – nâng cấp từ bản cũ ở cùng địa chỉ (8 phép thử), mở trang web lần đầu, lời báo AI, không có ô dán khóa, một trò chơi có tiếng đúng/sai, xin camera, chạy khi mất mạng. Đây là máy chủ tệp tĩnh **giả lập** trên máy thử, không phải Vercel thật.
- Chạy lại toàn bộ bài cũ trên bản 2.8: Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66, Bố cục 22/22, Tự chấm/tự đếm 18/18, Tiếng đúng/sai 26/26.
- **Chưa kiểm:** trang Vercel thật sau khi triển khai (chỉ kiểm được sau khi đẩy mã lên); camera và âm thanh thật trên trang web; tải bộ nhận diện camera từ mạng ở lớp học.

## 0-17. Cập nhật 2.7 (21 giờ ngày 11/10/2026) – Tiếng ĐÚNG / SAI khi chấm câu trả lời, ở mọi trò chơi

Thầy yêu cầu chọn trong thư mục `D:\THƯ VIỆN ÂM THANH\ÂM THANH HIEU ỨNG` một tiếng “đúng” và một tiếng “sai” rồi thêm vào tất cả trò chơi.

### 1. Hai tiếng được chọn
- **ĐÚNG:** `dung.mp3` của thầy → `app\assets\audio\tra-loi-dung.mp3`. **SAI:** `sai.mp3` của thầy → `app\assets\audio\tra-loi-sai.mp3`.
- **Tôi không nghe được âm thanh.** Tôi chọn theo tên tệp thầy đặt và theo số đo (độ dài, độ to, hình phổ), không theo cảm nhận bằng tai. Thầy cần nghe lại; không hợp thì báo, tôi đổi tệp khác.
- Hai tệp trong gói là **bản cắt gọn** (mỗi tệp khoảng 2,4 giây, cùng độ to), tệp gốc của thầy trong ổ D không bị đụng tới:
  - `dung.mp3` (dài 4,2 giây): bỏ 0,12 giây im lặng đầu, giữ 2,4 giây đầu, nhỏ dần ở cuối.
  - `sai.mp3` (dài 4,6 giây): phần đầu là gần 1 giây tiếng dạo nhỏ, tiếng chính tới sau khoảng 1,1 giây. Nếu để nguyên, học sinh chọn sai hơn 1 giây sau mới nghe thấy. Bản trong gói bắt đầu ngay trước tiếng chính, giữ 2,4 giây, nhỏ dần ở cuối.
- Không chọn: các tệp gắn thương hiệu (Discord, NFL, Mario), tệp lời nói trêu chọc (`đồ ngốc.mp3`, `Sai sai sai.mp3`, tiếng cười) vì không hợp để phát mỗi lần học sinh trả lời sai.
- Nguồn gốc và quyền sử dụng các tệp trong thư viện của thầy tôi không kiểm được.

### 2. Tiếng vang lên lúc nào
| Trò chơi | Lúc phát | Bật/tắt theo |
|---|---|---|
| Kéo co kiến thức | chọn đáp án (hoặc thầy xác nhận đúng/sai, hết giờ) | nút “Tiếng” của trò |
| Ai nhanh hơn | đội giành quyền trả lời đúng / sai / hết giờ | nút “Tiếng” của trò |
| Hộp quà bí mật | lúc máy chấm (gần 1 giây sau khi chọn) hoặc thầy xác nhận | công tắc âm thanh chung |
| Đường đua kiến thức | thầy xác nhận đúng / sai, hết giờ | công tắc âm thanh chung |
| Quiz Nghiêng Đầu | lúc ghi nhận đáp án | công tắc âm thanh chung |
| Ai là triệu phú | lúc công bố đáp án (2 giây sau khi chọn) | công tắc âm thanh chung |
| Bóng bay tri thức | chạm bóng đúng / sai, hết giờ | mục “Âm thanh” của trò |
| Bình chọn ngón tay | hết giờ đếm bằng camera, câu có đáp án: đáp án đúng nhiều phiếu nhất → ĐÚNG, ngược lại → SAI | mục “Âm thanh” của trò |

- Vòng quay kết nối không có câu trả lời nên không thêm. Bình chọn kiểu “Hỏi nhanh” (không có đáp án đúng) và khi thầy nhập phiếu bằng phím số: giữ tiếng báo cũ.
- Hộp quà và Đường đua phát cả khi ô “Tiếng hiệu ứng” của trò còn tắt theo mặc định (giống tiếng mừng chiến thắng ở bản 2.3).
- Tiếng “bíp” điện tử cũ lúc đúng/sai được thay bằng hai tệp này; không phát được tệp thì máy tự dùng lại tiếng bíp cũ.
- Không chồng tiếng: câu sau được chấm thì tiếng trước tắt; tiếng mừng chiến thắng vang lên thì tiếng đúng/sai nhường chỗ; máy cất giọng đọc câu kế tiếp thì tiếng đang ngân tự tắt.

### Tệp
- Mới: `app\dung-sai.js`, `app\assets\audio\tra-loi-dung.mp3`, `app\assets\audio\tra-loi-sai.mp3`, `kiem-thu\t-dung-sai.cjs`.
- Thay đổi: `app\index.html` (lời gọi ở 6 trò, không đổi cách chấm điểm), `app\bong-bay.js`, `app\binh-chon.js`, `app\mung-chien-thang.js`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-2.7`), `MO-HOC-MA-VUI.ps1` (nhãn). Bản trước nằm ở `backups\truoc-2.7\`.
- Hai tệp mp3 trên máy thầy lớn hơn bản trong kho thử vài nghìn byte vì công cụ chuyển tệp tự gắn nhãn nguồn gốc; phần âm thanh không đổi.

### Kiểm thử bản 2.7 – và phần CHƯA kiểm
- `kiem-thu\t-dung-sai.cjs`: 26/26 – từng trò phát đúng tệp vào đúng lúc, tắt tiếng của trò thì không phát, không chồng tiếng, phối hợp với tiếng mừng và giọng đọc, thiếu tệp thì dùng tiếng cũ, chạy được khi ngắt mạng. Camera, bàn tay và giọng đọc trong bài này là giả lập.
- Chạy lại toàn bộ bài cũ: Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66, Bố cục 22/22, Tự chấm/tự đếm 18/18.
- **Chưa kiểm:** tiếng thật qua loa (trình duyệt thử không có loa): hai tiếng nghe có hợp không, chỗ cắt có gọn không, độ to so với nhạc nền và giọng đọc. Chờ thầy nghe thử.

## 0-16. Cập nhật 2.6 (20 giờ 30 ngày 11/10/2026) – Bình chọn tự đếm sau khi đọc xong; Hộp quà tự chấm

### 1. Bình chọn ngón tay: máy đọc xong câu hỏi thì tự bắt đầu đếm ngược
- Khi máy đọc xong câu hỏi (thầy bấm nút loa, hoặc đang bật “Tự đọc khi sang câu mới”), trò chơi **tự bắt đầu đếm ngược** đủ số giây đã đặt, không cần bấm “Bắt đầu đếm”. Hết giờ tự chốt kết quả như cũ.
- Kết hợp “Tự đọc khi sang câu mới”: sang câu → máy đọc → tự đếm → hiện kết quả; thầy chỉ bấm “Câu tiếp theo”.
- Không tự đếm khi: thầy bấm dừng giữa chừng (máy chưa đọc xong); câu đó đã có kết quả; đang dùng cách “thầy cô nhập phiếu” (không có camera). Camera còn đang mở thì chờ tối đa 6 giây.
- Thiết lập của trò có thêm mục **“Sau khi máy đọc xong câu hỏi”**: *Tự bắt đầu đếm* (mặc định) / *Chờ thầy cô bấm*.

### 2. Hộp quà bí mật: tự chấm khi chọn đáp án
- Với câu có đáp án đúng (A–B–C–D, Đúng/Sai): bấm (hoặc gõ phím A–D) là chấm ngay. Phương án vừa chọn hiện **xanh ✓** nếu đúng, **đỏ ✗** nếu sai trong gần 1 giây để cả lớp kịp nhìn, rồi trò chơi tự chấm: đúng thì cộng điểm và mở phần quà; sai thì báo “Chưa đúng” (không lộ đáp án đúng, vì hộp chưa mở còn được chọn lại).
- Hai nút “Xác nhận đúng / Xác nhận sai” được thay bằng ghi chú “Tự chấm”. Nút “Chuyển quyền” vẫn còn.
- Câu không có đáp án đúng để so (trả lời ngắn, câu mở) vẫn do giáo viên bấm Xác nhận.
- Thiết lập của trò có ô **“Tự chấm khi chọn đáp án”** (mặc định bật); tắt đi thì như bản trước.
- Lượt tự chấm vẫn được ghi cho “Phân tích sau trò chơi”.
- **Đường đua kiến thức** vẫn chấm bằng nút Xác nhận như cũ (thầy chưa yêu cầu đổi).

### Tệp
- Thay đổi: `app\index.html` (hàm chọn đáp án của Hộp quà, ô thiết lập; không đổi cách tính điểm), `app\binh-chon.js`, `app\doc-to.js` (báo “đã đọc xong” cho trò chơi), `app\ban-chinh.css`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-2.6`), `MO-HOC-MA-VUI.ps1` (nhãn). Bản trước nằm ở `backups\truoc-2.6\`.

### Kiểm thử bản 2.6 – và phần CHƯA kiểm
- `kiem-thu\t-tu-dong.cjs`: 18/18 – Hộp quà: chấm đúng, chấm sai, bấm thêm trong lúc chờ, đóng câu hỏi lúc đang chờ, tắt/bật tự chấm, bộ Đúng/Sai; Bình chọn: đọc xong tự đếm, dừng giữa chừng, đã có kết quả, tự đọc + tự đếm cả một câu, “Chờ thầy cô bấm”, không dùng camera. Giọng đọc, camera và bộ nhận diện bàn tay trong bài này đều là giả lập.
- Chạy lại toàn bộ bài cũ: Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66, Bố cục 22/22.
- **Chưa kiểm:** với giọng Gemini thật và webcam thật trên máy thầy (thời điểm bắt đầu đếm có khớp lúc giọng dứt không); chờ thầy thử.

## 0-15. Cập nhật 2.5 (19 giờ 45 ngày 11/10/2026) – Bố cục vừa màn hình: Hộp quà bí mật, Bình chọn ngón tay

Sửa hai lỗi thầy báo, và hai chỗ cùng nguyên nhân tôi thấy khi đo lại.

### 1. Hộp quà bí mật – toàn màn hình bị mất phần câu hỏi
- **Nguyên nhân:** 8 hộp quà lớn chiếm gần hết chiều cao, câu hỏi bị đẩy xuống dưới mép màn hình (chỉ màn hình cao từ khoảng 930 px mới thấy).
- **Đã sửa:** khi câu hỏi (hoặc phần quà, hoặc bảng kết quả) đang mở, các hộp quà **thu nhỏ thành một dải** nằm cạnh thẻ người chơi; câu hỏi, 4 phương án và nút Xác nhận nằm ngay bên dưới; các nút phụ (Hoàn tác, Mở thủ công, Kết thúc) chuyển xuống sau câu hỏi. Hộp đang mở được viền tím. Lúc chọn hộp, hộp quà vẫn lớn như cũ.
- Áp dụng cho cả chế độ thường (trước đây cũng phải cuộn xuống mới thấy câu hỏi).
- Lời nhắc “Chọn một hộp quà” không còn bị gắn nút loa (nó không phải câu hỏi).

### 2. Bình chọn ngón tay – chỉ hiện 3 lựa chọn, bị che mất 1
- **Nguyên nhân:** danh sách phương án nằm trong một vùng cuộn ẩn có chiều cao cố định; trên màn hình thấp, hàng thứ tư nằm ngoài vùng nhìn thấy.
- **Đã sửa:** bỏ vùng cuộn ẩn. Các hàng phương án **tự co theo chiều cao màn hình** (từ 84 px xuống còn khoảng 40 px; trên màn hình thấp biểu tượng bàn tay và chữ A–D xếp ngang, nút + − xếp ngang). Nếu câu hỏi rất dài trên màn hình rất thấp, khung tự cao thêm (trang cuộn) chứ không che phương án.

### 3. Cùng nguyên nhân, sửa luôn
- **Đường đua kiến thức:** khi có câu hỏi, mỗi làn đua gọn thành một hàng (tên đội – đường đua – thống kê) để câu hỏi nằm trong màn hình.
- **Ai nhanh hơn** trên màn hình thấp (cao dưới 720 px): thanh công cụ, thẻ đội, dải “Bấm chuông” và phương án gọn hơn. Màn hình cao hơn giữ nguyên như cũ.

### Còn lại, chưa sửa
- Ở chế độ thường (không bấm Toàn màn hình) trên màn hình thấp, Kéo co, Ai nhanh hơn và Bóng bay vẫn phải cuộn mới thấy hết, vì phần đầu trang của ứng dụng chiếm chỗ. Khi chơi nên bấm **⛶ Toàn màn hình**.
- Bóng bay toàn màn hình ở 1280×600: mép dưới quả bóng lệch khỏi màn hình khoảng 6 px.

### Tệp
- Thay đổi: `app\ban-chinh.css` (toàn bộ phần bố cục), `app\binh-chon.js` (cách tính chiều cao khung), `app\doc-to.js` (lời nhắc Hộp quà không gắn nút loa), `app\index.html` (chỉ đổi nhãn bản dựng), `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-2.5`), `MO-HOC-MA-VUI.ps1` (nhãn). Không đổi luật chơi, điểm số. Bản trước nằm ở `backups\truoc-2.5\`.

### Kiểm thử bản 2.5 – và phần CHƯA kiểm
- `kiem-thu\t-bo-cuc.cjs`: 22/22 – đo vị trí thật của câu hỏi, phương án, nút ở 5 cỡ màn hình (1280×600, 1366×650, 1536×730, 1774×934, 1920×950), chế độ thường và toàn màn hình, câu hỏi ngắn và dài, lúc chọn hộp / mở câu hỏi / phần quà / kết quả, lúc đếm / kết quả bình chọn.
- Chạy lại toàn bộ bài cũ: Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25, Đọc to 66/66. (Bài Bóng bay: thêm 0,2 giây chờ trước khi đo “nhạc đã tắt” vì bài đo quá sớm, không phải lỗi ứng dụng.)
- Màn hình máy thầy (đọc được qua khung trình duyệt của Claude): rộng 1280 × cao 800 điểm, phóng to 150%. Đã đo thêm ở 1280×620, 1280×665, 1280×720 (cửa sổ trình duyệt thường) và 1280×800 (toàn màn hình): ở chế độ toàn màn hình cả bảy trò có câu hỏi đều hiện đủ câu hỏi và phương án; Bình chọn ngón tay ở chế độ thường hiện đủ 4 phương án.
- **Chưa kiểm:** chưa xem bằng mắt trên Chrome của thầy (khung trình duyệt của Claude đang ẩn nên không đo bố cục trực tiếp trên máy thầy được); chờ thầy xem trên máy thật.

## 0-14. Cập nhật 2.4 (19 giờ 11/10/2026) – Đọc to: bỏ lời dẫn, chờ đọc xong mới tính giờ, chỉnh tốc độ ngay trong trò chơi

Thầy đã nối được Gemini bằng khóa dạng `AQ.` và nghe được giọng AI đọc câu hỏi. Bản này sửa theo ba góp ý của thầy.

### 1. Đọc thẳng nội dung câu hỏi, bỏ lời dẫn
- **Nguyên nhân:** máy chủ nội bộ gắn lời dặn “Đọc rõ ràng, chậm rãi, thân thiện bằng tiếng Việt cho học sinh tiểu học:” lên trước câu hỏi rồi mới gửi cho giọng AI, và giọng AI đọc luôn cả lời dặn. Lỗi của tôi.
- **Đã sửa:** chỉ gửi đúng nguyên câu đang hiện trên màn hình. Quiz Nghiêng Đầu cũng không còn đọc thêm “Đúng hay sai?”; “Nghe thử” không còn lời chào.
- Các câu AI đã đọc và lưu trên máy từ bản trước (còn lời dẫn) không được dùng lại; lần đầu đọc lại mỗi câu sẽ phải chờ như câu mới.
- Trang đã tự yêu cầu máy chủ không kèm lời dặn nên **tải lại trang (Ctrl+F5) là có hiệu lực**. Bản sửa gốc nằm trong `ai-server.cjs`; khi nào tiện thầy chạy `KHOI-DONG-LAI-MAY-CHU.cmd` một lần để máy chủ nạp bản này.

### 2. Chờ đọc xong mới tính giờ (mặc định BẬT)
- Trong lúc máy đang chuẩn bị giọng và đang đọc, **đồng hồ và việc tự chuyển câu của trò chơi tạm chờ**; đọc xong chạy tiếp từ đúng chỗ cũ. Đồng hồ mờ và nhấp nháy nhẹ để thầy biết đang chờ.
- Áp dụng: Kéo co (thời gian câu hỏi, đếm ngược tự sang câu), Ai nhanh hơn (thời gian chờ giành quyền, thời gian trả lời, tự sang câu; **khi bật “Tự đọc”, chuông chỉ mở sau khi máy đọc xong câu hỏi**), Hộp quà, Đường đua, Bóng bay, Bình chọn ngón tay (đếm ngược), Chinh phục tri thức, Quiz Nghiêng Đầu, Chế độ giấy (đồng hồ thời gian chơi).
- Bấm dừng đọc, sang câu khác hay rời trò chơi thì đồng hồ chạy lại ngay; không bao giờ giữ quá 2 phút. Học sinh vẫn chọn đáp án được trong lúc máy đọc.
- Tắt lựa chọn này thì đồng hồ chạy trong lúc đọc như bản 2.3.

### 3. Tốc độ đọc và các lựa chọn ngay trong trò chơi
- Cạnh nút loa có thêm **nút bánh răng**. Bấm vào hiện bảng nhỏ: **Tốc độ đọc Chậm / Vừa / Nhanh**, “Chờ đọc xong mới tính giờ”, “Tự đọc khi sang câu mới”, “Đọc cả phương án A, B, C, D”. Chọn xong có hiệu lực từ lần đọc kế tiếp và được ghi nhớ. Bấm ra ngoài hoặc Esc để đóng.
- Các lựa chọn này cũng có ở Trợ lý AI → Kết nối AI → “🔊 Đọc to câu hỏi”.
- Với giọng AI, tốc độ được chỉnh bằng cách phát nhanh/chậm hơn (0,85 – 1 – 1,2 lần, giữ nguyên cao độ); với giọng của máy là tốc độ đọc của chính giọng đó.

### Tệp
- Thay đổi: `app\doc-to.js`, `app\index.html` (thêm điều kiện “đang đọc thì chờ” trong vòng đồng hồ của Kéo co, Ai nhanh hơn, Hộp quà, Đường đua, Chinh phục tri thức, Quiz Nghiêng Đầu, Chế độ giấy; không đổi luật chơi, điểm số), `app\bong-bay.js`, `app\binh-chon.js`, `app\ban-chinh.css`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-2.4`), `ai-server.cjs`, `MO-HOC-MA-VUI.ps1` (nhãn). Bản trước nằm ở `backups\truoc-2.4\`.

### Kiểm thử bản 2.4 – và phần CHƯA kiểm
- `kiem-thu\t-doc-to.cjs`: 66/66 (thêm 16 bài: bảng chọn nhanh, tốc độ, đồng hồ đứng yên trong lúc đọc ở từng trò, chuông Ai nhanh hơn chờ đọc xong, không giữ đồng hồ quên, nội dung gửi cho giọng AI đúng nguyên câu). Giọng đọc của trình duyệt và Gemini trong bài kiểm vẫn là giả.
- Chạy lại toàn bộ bài cũ, cả khi có và không có nút loa: Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 58/58, Bình chọn 43/43, Phân tích 28/28, Tiếng mừng 25/25.
- **Chưa kiểm:** tôi không nghe được tiếng thật, nên việc giọng Gemini còn hay hết lời dẫn, tốc độ Chậm/Nhanh nghe có vừa tai không phải chờ thầy nghe thử.

## 0-13. Cập nhật 2.3 (17 giờ 30 ngày 11/10/2026) – Tiếng mừng chiến thắng

### Có gì mới
- Tệp âm thanh thầy gửi (`Mừng.mp3`, 8 giây, phần có tiếng dài khoảng 4 giây) được đưa vào ứng dụng với tên `app\assets\audio\mung-chien-thang.mp3`. Phần âm thanh giữ nguyên từng byte; khi chép vào máy, công cụ chuyển tệp tự gắn thêm một nhãn nguồn gốc ở đầu tệp nên tệp trong gói nặng 136 876 byte thay vì 131 074 byte.
- Tiếng này phát **lúc kết thúc, khi có chiến thắng**, ở sáu trò **chưa có tiếng mừng riêng**:
  - **Ai nhanh hơn** – khi trò kết thúc (thay tiếng “tin tin” ngắn trước đây).
  - **Đường đua kiến thức** – khi một đội về đích, hoặc hết câu hỏi và đội đi xa nhất thắng.
  - **Hộp quà bí mật** – khi đã mở hết hộp.
  - **Chinh phục tri thức** – khi trả lời đúng hết (màn “Xuất sắc!”); thua thì không phát.
  - **Quiz Nghiêng Đầu** – ở màn “Hoàn thành”.
  - **Bóng bay tri thức** – ở màn kết quả (thay tiếng “tin tin” ngắn trước đây).
- **Không đổi** ở các trò đã có tiếng mừng riêng: **Kéo co kiến thức** (`win.mp3`) và **Vòng quay kết nối** (tiếng thắng cuộc, cổ vũ). **Bình chọn ngón tay** và **Chế độ giấy** không có đội thắng nên không phát.
- Bấm **Chơi lại**, **Về thư viện** hoặc chuyển sang màn hình khác khi tiếng đang phát thì tiếng tự tắt.
- Nếu không phát được tệp (thiếu tệp, trình duyệt chặn) thì trò dùng lại tiếng cũ của mình; trò chơi không bị ảnh hưởng.

### Bật/tắt và âm lượng
- **Ai nhanh hơn:** theo nút “🔊 Tiếng: Bật/Tắt” và thanh âm lượng hiệu ứng của trò. **Bóng bay:** theo mục “Âm thanh” trong thiết lập.
- **Đường đua, Hộp quà:** ô “Tiếng hiệu ứng” của hai trò này mặc định đang **tắt**; tiếng mừng vẫn phát để lúc về đích không bị im lặng (ô bật thì âm lượng theo thanh trượt của trò). **Chinh phục tri thức, Quiz Nghiêng Đầu:** không có nút tiếng riêng. Bốn trò này chỉ im khi tắt âm thanh chung của ứng dụng (bảng âm thanh ở Vòng quay kết nối).
- Giáo viên bấm “Kết thúc” giữa chừng ở Đường đua và Hộp quà (chưa có đội thắng) thì không phát – giống Kéo co.

### Tệp
- Mới: `app\mung-chien-thang.js`, `app\assets\audio\mung-chien-thang.mp3`. Thay đổi: `app\index.html` (lời gọi tiếng mừng ở hàm kết thúc của năm trò; không đổi luật chơi, điểm số), `app\bong-bay.js`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-2.3`, có tệp âm thanh mới để dùng khi mất mạng), `MO-HOC-MA-VUI.ps1` (nhãn). Bản trước nằm ở `backups\truoc-2.3\`.
- Sửa `SHA256SUMS.txt`: hai dòng của `nhac-boc-tham.mp3` và `nhac-nghich-ngom.mp3` trước đây ghi mã của tệp gốc thầy gửi thay vì mã của tệp thực tế đang nằm trong gói từ bản 1.5 (khác ở nhãn nguồn gốc mà công cụ chuyển tệp tự gắn vào đầu tệp, phần âm thanh như nhau); nay ghi đúng theo tệp thực tế. Hai tệp nhạc không thay đổi.

### Sửa lỗi ngay sau đó (17 giờ 55): máy chủ không nhận khóa Gemini dạng mới
- Thầy dán khóa do Google AI Studio vừa cấp (bắt đầu bằng `AQ.`) thì ứng dụng báo “Khóa không đúng định dạng”. Lỗi của tôi: máy chủ nội bộ chỉ nhận dạng khóa cũ `AIza…`, không cho dấu chấm. Từ giữa năm 2026 AI Studio chỉ còn cấp khóa dạng `AQ.`.
- Đã sửa `ai-server.cjs`: nhận cả hai dạng (vẫn chặn khoảng trắng, kí tự lạ). Khi Google từ chối khóa hoặc mô hình, thông báo nay kèm nguyên văn lí do của Google (không chứa khóa) để dễ tìm nguyên nhân.
- **Phải chạy lại `KHOI-DONG-LAI-MAY-CHU.cmd` một lần nữa** thì bản sửa mới có hiệu lực (máy chủ chỉ nạp tệp này lúc khởi động). Bản cũ của tệp nằm ở `backups\truoc-2.3.1\`.
- Đã xác nhận trên máy thầy: tệp `KHOI-DONG-LAI-MAY-CHU.cmd` chạy được trên Windows (máy chủ khởi động lại lúc 17 giờ 48, không ghi lỗi).
- Kiểm thử: `kiem-thu\t-ai.cjs` 58/58 (thêm hai bài về khóa dạng mới) – vẫn với Gemini giả. **Chưa kiểm:** khóa `AQ.` thật với Google; trên diễn đàn của Google có người báo khóa `AQ.` bị từ chối (401) ở một số tài khoản, nên bước “Kiểm tra kết nối” của thầy mới cho biết chắc.

### Kiểm thử bản 2.3 – và phần CHƯA kiểm
- `kiem-thu\t-mung.cjs`: 25/25 – chơi thật từng trò tới lúc kết thúc và kiểm tệp được phát đúng một lần, đúng âm lượng; không phát khi thua, khi tắt tiếng, khi kết thúc giữa chừng; tự tắt khi Chơi lại/Về thư viện/đổi màn hình; Kéo co vẫn dùng `win.mp3`; thiếu tệp thì dùng tiếng cũ; ngắt mạng vẫn phát được.
- Chạy lại toàn bộ bài cũ: Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 56/56, Bình chọn 43/43, Phân tích 28/28, Đọc to 50/50.
- **Chưa kiểm:** trình duyệt thử không có loa nên tôi chỉ kiểm được việc tệp ĐƯỢC PHÁT, chưa nghe tiếng thật trên loa lớp (to/nhỏ so với nhạc nền và tiếng reo của học sinh); Chrome của thầy. Chờ thầy nghe thử và nghiệm thu.

## 0-12. Cập nhật 2.2 (16 giờ 11/10/2026) – Đọc to câu hỏi

### Có gì mới
- **Nút loa ngay sau câu hỏi** trong Kéo co, Ai nhanh hơn, Hộp quà, Đường đua, Chinh phục tri thức, Quiz Nghiêng Đầu, Bóng bay, Bình chọn ngón tay (khi dùng bộ câu hỏi) và Chế độ giấy. Bấm để nghe câu hỏi rồi lần lượt A, B, C, D; bấm lần nữa để dừng. Sang câu khác hoặc rời trò chơi thì tự dừng.
- **Đọc thành lời các kí hiệu:** `27 + 15 = ?` → “27 cộng 15 bằng bao nhiêu?”, `5 m = ... cm` → “5 mét bằng bao nhiêu xăng-ti-mét”, phân số, phần trăm, ngày tháng, dấu so sánh. Câu chữ thường giữ nguyên.
- **Nhạc nền tự nhỏ lại** (còn một phần tư) trong lúc đọc, đọc xong trở về mức cũ – áp dụng cho nhạc của cả sáu trò có nhạc nền.
- **Hai nguồn giọng:** (1) giọng tiếng Việt có sẵn trong máy/trình duyệt – phát ngay, không cần mạng; (2) giọng AI Gemini qua máy chủ nội bộ – tự nhiên hơn, cần khóa và Internet, lần đầu đọc một câu phải chờ vài giây, câu đã đọc được lưu trên máy (tối đa 150 câu gần nhất) nên lần sau phát ngay và không tốn lượt. Mặc định dùng giọng của máy trước; nếu giọng của máy hỏng thì tự chuyển sang giọng AI.
- **Cài đặt:** Trợ lý AI → Kết nối AI → **🔊 Đọc to câu hỏi**: chọn nguồn giọng, giọng, tốc độ (Chậm/Vừa/Nhanh), có đọc phương án hay không, **tự đọc mỗi khi sang câu mới**, nút **Nghe thử**.
- Chỉ câu hỏi và phương án được đọc/gửi đi; tên học sinh, tên đội không được đọc và không được gửi.

### QUAN TRỌNG: máy của thầy hiện CHƯA có giọng đọc tiếng Việt
- Kiểm tra trực tiếp trên máy thầy (qua khung trình duyệt của Claude, 15 giờ 30 ngày 11/10): Windows chỉ có ba giọng tiếng Anh (David, Mark, Zira), không có giọng tiếng Việt; máy chủ nội bộ vẫn là tiến trình cũ, chưa có khóa Gemini.
- Vì vậy **nút loa chưa hiện** trong trò chơi (ứng dụng cố ý không hiện nút bấm mà không kêu). Mọi thứ khác chạy như bản 2.1.
- Bật bằng **một trong hai cách**:
  1. **Giọng AI Gemini:** chạy `KHOI-DONG-LAI-MAY-CHU.cmd`, rồi dán khóa ở Trợ lý AI → Kết nối AI (xem mục 0-9). Có khóa là nút loa tự hiện.
  2. **Giọng tiếng Việt của Windows** (miễn phí, không cần mạng khi dùng): Cài đặt Windows → Thời gian & ngôn ngữ → Giọng nói (Speech) → Thêm giọng nói (Add voices) → Tiếng Việt. Tải xong, đóng hẳn trình duyệt rồi mở lại ứng dụng. (Đường dẫn theo hướng dẫn của Windows; tôi không tự đổi cài đặt hệ thống của thầy và chưa thử được bước này trên máy thầy.)
- Sau khi bật, vào Trợ lý AI → Kết nối AI → **Nghe thử** để nghe giọng trước khi dùng trên lớp.

### Tệp
- Mới: `app\doc-to.js`. Thay đổi: `app\index.html` (nạp tệp mới; ba chỗ đặt âm lượng nhạc của Kéo co và Ai nhanh hơn nhân thêm hệ số “đang đọc”; không đổi luật chơi), `app\nhac-nen.js` (hai chỗ đặt âm lượng tương tự), `app\tro-ly-ai.js` (chỗ hiện phần cài đặt), `app\ban-chinh.css`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-2.2`), `MO-HOC-MA-VUI.ps1` (nhãn). Bản trước nằm ở `backups\truoc-2.2\`.
- Giọng AI đã đọc được lưu trong một cơ sở dữ liệu riêng của trình duyệt (`hmv_doc_to_v1`), tách khỏi Kho câu hỏi và dữ liệu lớp.

### Kiểm thử bản 2.2 – và phần CHƯA kiểm
- `kiem-thu\t-doc-to.cjs`: 50/50. Trong bài này **giọng đọc của trình duyệt là giả** (ghi lại câu được đọc, không phát tiếng) và **Gemini là giả**: kiểm nút loa ở 9 trò, nội dung được đọc, dừng/đổi câu/rời trò, nhạc nền nhỏ lại, cài đặt được ghi nhớ, tự đọc, giọng AI có lưu đệm, hết lượt AI (429), giọng máy hỏng → chuyển giọng AI, máy không có giọng → không hiện nút, bố cục ở 1920/1366/1024/420, 22 mẫu chuyển kí hiệu thành lời.
- Chạy lại toàn bộ bài cũ ở hai trạng thái (không có giọng – như máy thầy hiện nay; có giọng – nút loa hiện trong trò): Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, tên 55/55, AI 56/56, Bình chọn 43/43, Phân tích 28/28.
- **Chưa kiểm (không thể kiểm trong môi trường thử):** tiếng thật phát ra loa; chất lượng giọng “Microsoft An” của Windows và giọng Gemini thật khi đọc tiếng Việt (nhất là số thập phân, đơn vị); thời gian chờ và giới hạn lượt miễn phí của giọng Gemini; Chrome của thầy. Chờ thầy nghe thử và nghiệm thu.

## 0-11. Cập nhật 2.1 (chiều 11/10/2026) – Phân tích sau trò chơi

### Có gì mới
- Mỗi khi một câu hỏi được chấm trong **Kéo co, Ai nhanh hơn, Hộp quà, Chinh phục tri thức, Quiz Nghiêng Đầu, Bóng bay, Bình chọn ngón tay**, ứng dụng ghi lại: câu nào, phương án được chọn, đúng hay sai (Bình chọn: số phiếu từng phương án). **Không ghi tên học sinh, tên đội.**
- **Trợ lý AI → thẻ “📈 Phân tích”:** số lượt trả lời, tỉ lệ đúng, bảng câu hỏi xếp từ yếu nhất kèm “hay chọn sai phương án nào”; lọc theo Hôm nay / 7 ngày / Tất cả, theo bộ câu hỏi, hoặc chỉ câu đúng dưới 60%.
- **📦 Tạo bộ “Ôn lại chỗ sai”** (không cần mạng, không cần AI): gom các câu đúng dưới 60% thành một bộ mới trong Kho → **Chơi ngay**.
- **✨ AI nhận xét và soạn câu tương tự** (cần Gemini): AI nêu chỗ lớp chưa vững, lỗi thường gặp, gợi ý dạy lại trong 5–10 phút, và soạn 5–10 câu ôn mới → chuyển sang thẻ Tạo câu hỏi nhanh để thầy duyệt, lưu, chơi. AI chỉ nhận câu hỏi và số lượt đúng/sai.
- Màn tổng kết của Bình chọn ngón tay có nút **📈 Xem phân tích**.

### Cần hiểu đúng số liệu
- Trong trò chơi theo đội, mỗi lượt là câu trả lời của **một đội hoặc một bạn**, không phải cả lớp; chỉ Bình chọn ngón tay mới là số phiếu của nhiều bạn. Đây là gợi ý để hỏi lại, **không phải điểm số** và không dùng để đánh giá học sinh.
- Số liệu nằm trong trình duyệt của máy này (tối đa 3000 lượt gần nhất). Nút **🗑 Xóa số liệu** (bấm xác nhận lần hai) chỉ xóa số liệu phân tích, không đụng Kho câu hỏi hay dữ liệu lớp.
- Kéo co với câu hỏi mở (giáo viên bấm đúng/sai) vẫn được ghi đúng/sai nhưng không có “phương án đã chọn”.

### Tệp
- Mới: `app\ket-qua.js`. Thay đổi: `app\index.html` (năm chỗ gọi ghi kết quả trong hàm chấm của năm trò cũ; không đổi luật chơi), `app\bong-bay.js`, `app\binh-chon.js`, `app\tro-ly-ai.js` (thêm thẻ Phân tích), `app\ban-chinh.css`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-2.1`), `MO-HOC-MA-VUI.ps1`, tệp này. Bản cũ ở `backups\truoc-2.1\`. Không cần khởi động lại máy chủ cho bản này.

### Kiểm thử bản 2.1 – và phần CHƯA kiểm
- `kiem-thu\t-ket-qua.cjs`: 28/28 – chơi thật từng trò trong trình duyệt thử và kiểm lượt được ghi (7 trò), tổng hợp, lọc, bộ ôn, AI nhận xét (Gemini giả), không chứa tên học sinh, lưu bền, giới hạn 3000 lượt, xóa có xác nhận.
- Chạy lại toàn bộ bài cũ: phần AI 56/56, Bình chọn 43/43, tên 55/55, Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40.
- **Chưa kiểm:** AI nhận xét với Gemini thật; Chrome của thầy. Chờ thầy nghiệm thu.

## 0-10. Cập nhật 2.0 (chiều 11/10/2026) – Bình chọn ngón tay

### Có gì mới
- **Trò mới “🖐️ Bình chọn ngón tay”** (Hoạt động → thư viện; trang chủ → Chơi bằng camera; Kho → Chơi ngay): học sinh giơ **1, 2, 3, 4 ngón** để chọn **A, B, C, D**; camera AI đếm phiếu và vẽ biểu đồ.
- Hai cách hỏi: **Hỏi nhanh** (thầy cô đọc câu hỏi, 2–4 lựa chọn) hoặc **dùng bộ A–B–C–D, Đúng/Sai trong Kho** (hiện câu hỏi, tô đáp án đúng, báo “x/y bạn chọn đúng”; Đúng/Sai: 1 ngón = Đúng, 2 ngón = Sai).
- Bấm **Bắt đầu đếm** (hoặc phím cách) → đếm ngược 4–12 giây → tự chốt. **Đếm thêm nhóm khác** để cộng dồn từng tổ thành phiếu cả lớp; **Đếm lại**; sửa tay bằng nút **+ / −** hoặc phím 1–4 (Shift + số để trừ).
- **Kết thúc** → bảng tổng kết từng câu: số phiếu mỗi lựa chọn, tỉ lệ đúng, câu cần ôn nhất.
- Không có camera vẫn dùng được: thầy cô đếm tay giơ rồi bấm phím 1–4.

### Cách đếm và giới hạn cần biết
- Chỉ tính ngón trỏ, giữa, áp út, út; **không tính ngón cái**. Chỉ tính bàn tay **đang giơ thẳng lên**; tay để trên bàn, tay chúc xuống không tính. Nắm tay = không bỏ phiếu. Mỗi bàn tay là một phiếu (giơ hai tay là hai phiếu).
- Mỗi lượt dò: cả khung hình + 6 ô phóng to chồng mép, rồi gộp bàn tay trùng. Máy chậm (một lượt quá 1,1 giây) tự chuyển sang chỉ dò cả khung.
- **Camera đếm sót hoặc nhầm là chuyện có thể xảy ra**, nhất là khi tay ở xa, bị che, chụm sát nhau hoặc thiếu sáng. Vì vậy nên cho **từng nhóm 6–10 bạn đứng cách camera 1–2,5 mét**, tay giơ cao, tách xa nhau, rồi cộng dồn; và luôn có nút +/− để thầy cô sửa. Không nên dùng để chấm điểm.
- Lần đầu cần Internet để tải bộ nhận diện bàn tay (dùng chung với Bóng bay tri thức). Không lưu, không gửi hình ảnh.

### Tệp
- Mới: `app\binh-chon.js`. Thay đổi: `app\ban-tay-camera.js` (thêm chế độ dò ảnh tĩnh theo ô; chế độ video của Bóng bay giữ nguyên), `app\index.html`, `app\ban-chinh.css`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-2.0.1`), `app\trang-chu.js` (thêm dòng thứ ba ở “Chơi bằng camera”, cột phải gọn lại), `app\kho-cau-hoi.js`, `app\question-quick-stage6.js`, `MO-HOC-MA-VUI.ps1`, tệp này. Bản cũ ở `backups\truoc-2.0\`. **Không cần khởi động lại máy chủ cho bản này.**

### Kiểm thử bản 2.0 – và phần CHƯA kiểm
- Chromium không giao diện, camera giả, **bộ nhận diện giả** (`kiem-thu\t-binh-chon.cjs`, `fake-hands.mjs`): 43/43 – đếm 1–4 ngón, bỏ nắm tay/tay chúc xuống/ngón cái, gộp bàn tay trùng giữa các ô, cộng dồn, sửa tay, 2 lựa chọn, Đúng/Sai, bộ trong Kho, tổng kết, máy chậm, không camera, tắt camera khi rời đi, vừa màn hình 1366×768 và 1774×934.
- Chạy lại toàn bộ bài cũ: tên 55/55, Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc 40/40, phần AI 56/56 (Gemini giả).
- **Mô hình MediaPipe thật, chạy trong trình duyệt trên máy thầy, với ảnh mẫu:** ảnh một bàn tay – chỉ một ngón → 1, chữ V → 2, hai bàn tay xòe → 4 và 4, giơ ngón cái lên/xuống → 0 (đúng cả 5 ảnh). Sau đó chạy đúng trò Bình chọn trên máy thầy với camera giả phát ảnh nhóm thật (ảnh công khai trên Wikimedia Commons, bàn tay chỉ cao 25–50 điểm ảnh, mỗi lượt dò khoảng 0,5–0,7 giây): ảnh ba bạn gái giơ chữ V → đúng 4/4 bàn tay, bàn tay cầm ô bị loại đúng; ảnh nhóm trẻ đứng chen nhau có 6 chữ V → đúng 4, nhầm 1 (chữ V bị đếm thành 3 ngón), sót 1, ba bàn tay không giơ bị loại đúng; ảnh lớp học giơ tay → thấy 3 bàn tay xòe (hai tay đếm 4, một tay đếm 3). Nghĩa là với tay nhỏ, chen nhau thì **vẫn có sót và nhầm**.
- **Chưa kiểm:** camera thật với học sinh thật trong lớp (khoảng cách, ánh sáng, tốc độ máy); bàn tay giơ 3 ngón trên ảnh thật. Chờ thầy nghiệm thu.

## 0-9. Cập nhật 1.9 (chiều 11/10/2026) – Trợ lý AI nối Gemini

### Việc thầy cần làm một lần để bật AI
1. Bấm đúp **`KHOI-DONG-LAI-MAY-CHU.cmd`** (trong thư mục này) để máy chủ nội bộ nạp phần AI, rồi tải lại trang (F5). Nếu tệp này báo lỗi: khởi động lại máy tính rồi bấm đúp `MO-HOC-MA-VUI.cmd` như thường lệ.
2. Vào **Trợ lý AI → Kết nối AI**, dán khóa Gemini (tạo ở aistudio.google.com → Get API key), bấm **Lưu khóa** rồi **Kiểm tra kết nối**.
   - Cách khác: mở `CAI-DAT-AI\khoa-gemini.txt` bằng Notepad, dán khóa vào một dòng riêng, lưu lại.
   - Khóa chỉ nằm trong tệp đó trên máy thầy; không nằm trong trang web, không nằm trong bản sao lưu. Đừng gửi tệp này cho ai.

### Có gì mới
- **Mục “✨ Trợ lý AI”** ở thanh bên và ở trang chủ, gồm ba thẻ:
  - **⚡ Tạo câu hỏi nhanh:** chọn lớp, môn, bài, số câu, dạng (A–B–C–D, Đúng/Sai, hỗn hợp, trả lời ngắn), mức độ theo Thông tư 27; có thể dán nội dung bài học hoặc thêm tối đa 4 ảnh trang sách. AI soạn → thầy sửa, bỏ bớt → **Lưu vào Kho** hoặc **Lưu và chơi ngay** (mở luôn hộp chọn trò chơi). Có nút **Soạn thêm** (tránh trùng câu đã có).
  - **🔎 AI rà soát** (ở bước duyệt): AI tự giải lại từng câu, gắn nhãn ổn / nên chỉnh / sai, nêu lý do, đề nghị bản sửa để thầy bấm **Áp dụng**. AI rà soát cũng có thể nhầm; thầy quyết định cuối cùng.
  - **💬 Trợ lý Sư phạm:** sáu thẻ việc – câu hỏi cho trò chơi; ma trận và đề kiểm tra; lời nhận xét học sinh; hoạt động khởi động/củng cố; góp ý tiết dạy theo nghiên cứu bài học (kèm dàn ý biên bản); hỏi tự do. Câu trả lời có nút **Sao chép** và **Tải tệp Word**.
  - **⚙️ Kết nối AI:** dán khóa, kiểm tra kết nối, xóa khóa; vẫn giữ **cách dán ChatGPT** (không cần khóa) làm dự phòng.
- **Bảo vệ thông tin học sinh:** họ tên có trong danh sách lớp được tự thay bằng bí danh `[HS1]`, `[HS2]`… trước khi gửi và trả lại tên trên màn hình. Chỉ nhận ra họ tên đầy đủ đúng như trong danh sách; tên gọi một chữ (“An”, “Hoa”) không được thay, nên thầy cô không nên gõ thông tin riêng tư của học sinh.
- **Với khóa miễn phí**, Google có thể dùng nội dung gửi đi để cải tiến sản phẩm và có giới hạn số lượt mỗi phút, mỗi ngày.

### Cấu trúc kỹ thuật
- `server.cjs` nạp thêm `ai-server.cjs`: nhận `/api/ai/status`, `/api/ai/key`, `/api/ai/generate`, `/api/ai/tts`; chỉ nhận yêu cầu từ chính trang ứng dụng trên máy này (chặn trang web khác); khóa gửi tới Google qua tiêu đề, không nằm trên đường dẫn.
- Mô hình mặc định `gemini-3.8-flash`, tự chuyển sang `gemini-3.5-flash-lite` khi hết lượt hoặc lỗi. Muốn đổi: ghi tên mô hình (mỗi dòng một tên) vào `CAI-DAT-AI\mo-hinh.txt`.
- Câu lệnh gửi AI nằm ở `app\tro-ly-ai.js` (sửa được mà không cần khởi động lại máy chủ).
- Tệp mới: `ai-server.cjs`, `KHOI-DONG-LAI-MAY-CHU.cmd`, `app\tro-ly-ai.js`. Tệp thay đổi: `server.cjs`, `app\index.html`, `app\ban-chinh.css`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-1.9`, không lưu đệm `/api/`), `app\trang-chu.js`, `MO-HOC-MA-VUI.ps1`, tệp này. Bản cũ nằm ở `backups\truoc-1.9\`. Không đụng dữ liệu, không đổi mã trò chơi.

### Kiểm thử bản 1.9 – và phần CHƯA kiểm
Chromium không giao diện (Playwright) trên máy của trợ lý, **dùng Gemini giả** (`kiem-thu\mock-gemini.cjs`):
- Phần AI (`kiem-thu\t-ai.cjs`): 56/56 – 17 mục cho máy chủ (khóa, chặn trang lạ, chuyển mô hình dự phòng, lỗi khóa, lọc nội dung, tệp WAV), 39 mục cho giao diện (tạo – rà soát – sửa – lưu – chơi Kéo co bằng bộ vừa soạn; ẩn tên học sinh; ma trận hiển thị thành bảng; tải Word; máy chủ bản cũ).
- Chạy lại toàn bộ bài cũ: tên ứng dụng 55/55, Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc nền 40/40.
- **Chưa kiểm:** gọi Gemini thật (cần khóa của thầy) – tên mô hình, chất lượng câu hỏi tiếng Việt, tốc độ, giới hạn lượt; tệp `KHOI-DONG-LAI-MAY-CHU.cmd` trên Windows; Chrome của thầy. Chờ thầy nghiệm thu.

## 0-8. Cập nhật 1.8 (13 giờ 20 ngày 11/10/2026) – nhãn “Ngày hội Chuyển đổi số 2026”

- **Ảnh bìa:** thêm một nhãn nhỏ kiểu tem dán ở góc phải (dưới ô logo trường): “NGÀY HỘI · 2026 / CHUYỂN ĐỔI SỐ”, nền xanh ngọc – xanh dương, số 2026 trên nền vàng, hơi nghiêng. Nhãn không che tên trường, tên chính, dòng phụ và hai ô logo; không bắt chuột nên không cản thao tác.
- **Gỡ sau ngày hội:** mở `app\index.html`, tìm `cover-event` và xóa đúng thẻ `<div class="cover-event" …>…</div>`; hoặc tạm ẩn bằng cách thêm `display:none!important` vào quy tắc `.cover-event` ở cuối `app\ban-chinh.css` (đoạn “BAN-CHINH 1.8”).
- Tệp thay đổi: `app\index.html`, `app\ban-chinh.css`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-1.8`), `MO-HOC-MA-VUI.ps1`, tệp này. Bản cũ nằm ở `backups\truoc-1.8\`. Không đụng dữ liệu, không đổi mã trò chơi.

### Kiểm thử bản 1.8
Chromium không giao diện (Playwright) trên máy của trợ lý:
- Tên ứng dụng + dòng phụ + nhãn sự kiện (`kiem-thu\t-ten-ung-dung.cjs`): 55/55 – ba cỡ màn hình 1366, 1774, 420.
- Chạy lại toàn bộ bài cũ: Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc nền 40/40.
- Chưa kiểm trên Chrome của thầy; chờ thầy nghiệm thu.

## 0-7. Cập nhật 1.7 (13 giờ 11/10/2026) – dòng phụ chữ viết tay trên ảnh bìa

- **Ảnh bìa:** dưới tên chính “HỌC MÀ VUI” thêm dòng **“Nền tảng lớp học số thông minh Tiểu học”** bằng chữ viết tay nét cọ (phông Pacifico), màu cam, viền sáng, tô đậm thêm một chút; bên dưới có nét gạch chân vẽ tay hai màu xanh ngọc – vàng (cùng tông với logo). Cỡ chữ tự co theo bề rộng ảnh bìa nên luôn nằm trên một dòng.
- **Phông chữ:** `app\assets\fonts\Pacifico-Vietnamese.woff2` (33 KB) – phông Pacifico của Google Fonts, giấy phép SIL Open Font License, đã rút gọn còn bộ chữ tiếng Việt đầy đủ + chữ số + dấu câu; nằm trong gói và trong bộ nhớ đệm ngoại tuyến nên không cần mạng. Tệp được tải qua trình duyệt trên máy thầy rồi đối chiếu mã băm SHA-256 trước khi đưa vào gói.
- **Cột trái:** khôi phục khối logo như trước bản 1.6 (logo + “HỌC MÀ VUI / ThayKhaiEdu”). Các chỗ khác của bản 1.6 giữ nguyên (ảnh bìa không còn dòng tổ chuyên môn, tên thẻ trình duyệt là “HỌC MÀ VUI”).
- Muốn đổi câu chữ: sửa trong `app\index.html` (tìm `school-sub-text`); muốn đổi màu/cỡ: cuối tệp `app\ban-chinh.css` (đoạn “BAN-CHINH 1.7”).
- Tệp thay đổi: `app\index.html`, `app\ban-chinh.css`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-1.7`), `MO-HOC-MA-VUI.ps1`, tệp này; tệp mới: phông chữ nói trên. Bản cũ nằm ở `backups\truoc-1.7\`. Không đụng dữ liệu, không đổi mã trò chơi.

### Kiểm thử bản 1.7
Chromium không giao diện (Playwright) trên máy của trợ lý:
- Tên ứng dụng + dòng phụ (`kiem-thu\t-ten-ung-dung.cjs`): 49/49 – ba cỡ màn hình 1366, 1774, 420.
- Chạy lại toàn bộ bài cũ: Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc nền 40/40.
- Chưa kiểm trên Chrome của thầy; chờ thầy nghiệm thu.

## 0-6. Cập nhật 1.6 (đầu giờ chiều 11/10/2026) – tên sản phẩm

Sản phẩm đại diện Trường Tiểu học Trần Văn Ơn dự Ngày hội Chuyển đổi số nên bỏ phần nhận diện của tổ và của cá nhân:

- **Ảnh bìa:** bỏ dòng “📚 TỔ CHUYÊN MÔN KHỐI 4”; tên chỉ còn **HỌC MÀ VUI** (cho chữ lớn hơn vì tên đã ngắn). Dòng “TRƯỜNG TIỂU HỌC TRẦN VĂN ƠN” giữ nguyên.
- **Bỏ hậu tố “– ThayKhaiEdu”** ở mọi chỗ hiện chữ: ảnh bìa, cột trái, tên thẻ trình duyệt, hai thẻ “Nhận diện” trong Cài đặt (dòng phụ nay là “Trường Tiểu học Trần Văn Ơn”).
- **Chưa đổi (chờ thầy quyết định):** phần tên bổ sung sau “HỌC MÀ VUI” – chưa gắn cho tới khi thầy chọn; ảnh logo ở cột trái (`app\thaykhaiedu-logo.png`) vẫn là logo có chữ ThayKhaiEdu; ô “Logo Tổ 4” trong Cài đặt và mục “Tổ chuyên môn” trong hồ sơ giáo viên là dữ liệu của thầy nên giữ nguyên.
- Tệp thay đổi: `app\index.html`, `app\ban-chinh.css`, `app\sw.js` (bộ nhớ đệm `hmv-ban-chinh-1.6`), `MO-HOC-MA-VUI.ps1`, tệp này. Bản cũ nằm ở `backups\truoc-1.6\`. Không đụng dữ liệu (IndexedDB/localStorage), không đổi mã trò chơi.

### Kiểm thử bản 1.6
Chromium không giao diện (Playwright) trên máy của trợ lý, chạy đúng mã trong `app\`:
- Tên ứng dụng (mới, `kiem-thu\t-ten-ung-dung.cjs`): 34/34 – ba cỡ màn hình 1366, 1774, 420; đi qua 7 màn hình không còn chữ cũ đang hiển thị.
- Chạy lại toàn bộ bài cũ: Kho 70/70, Quiz 43/43, Kéo co 44/44, Vòng quay 63/63, toàn màn hình 52/52, Ai nhanh hơn 47/47 + nhạc 25/25, Bóng bay 50/50, trang chủ + nhạc nền 40/40.
- Chưa kiểm trên Chrome của thầy; chờ thầy nghiệm thu.

## 0-5. Cập nhật 1.5 (trưa 11/10/2026)

### 1) Nhạc nền cho các trò còn thiếu
| Trò chơi | Nhạc nền | Ghi chú |
|---|---|---|
| Kéo co kiến thức | nhạc nền của ứng dụng (`background.mp3`) | có từ bản 1.1 |
| Ai nhanh hơn | “Giai điệu trống vui nhộn” | có từ bản 1.3 |
| Hộp quà bí mật | **“Bốc thăm trúng thưởng”** (tệp thầy gửi) | mới |
| Chinh phục tri thức | **“Bốc thăm trúng thưởng”** | mới |
| Quiz Nghiêng Đầu | **“Vui vẻ nghịch ngợm”** (tệp thầy gửi) | mới |
| Bóng bay tri thức | “Giai điệu trống vui nhộn” | mới |

- Hai tệp mới có khoảng lặng ở đầu/cuối; ứng dụng phát lặp theo một đoạn đúng nhịp (120 nhịp/phút) nên không hở tiếng: “Bốc thăm” lặp 0,015 s → 12,015 s; “Nghịch ngợm” lặp 1,015 s → 17,015 s.
- Nhạc phát khi đang chơi, ngưng khi tạm dừng hoặc rời màn hình, tắt khi kết thúc. Mỗi trò có nút “🎵 Nhạc nền: Bật/Tắt”, lựa chọn được ghi nhớ.
- Mã nằm ở `app/nhac-nen.js`; tệp này chỉ quan sát màn hình trò chơi, không sửa mã của từng trò.
- Chưa gắn nhạc cho ba trò đang ẩn khỏi thư viện (Đường đua, Ống kính may mắn, Chế độ giấy).

### 2) Bỏ “Lật mảnh ghép”, thêm trò mới “🎈 Bóng bay tri thức”
- **Điểm nhấn công nghệ:** thực tế tăng cường (AR) + AI nhận diện bàn tay (MediaPipe Hand Landmarker, chạy ngay trên máy). Hình ảnh lớp hiện như tấm gương; đáp án là những quả bóng bay lơ lửng trên hình; học sinh **giơ tay chạm vào quả bóng trong không khí**, giữ khoảng 0,8 giây là bóng nổ.
- Ứng dụng tự chấm và tự chuyển câu; cuối lượt có bảng kết quả và sao.
- Cách chơi: cả lớp chung điểm, hoặc hai đội luân phiên. Số câu 5/10/tất cả; thời gian mỗi câu tùy chọn.
- Dùng câu A–B–C–D và Đúng/Sai trong Kho (Kho → “Chơi ngay” → Bóng bay tri thức), hoặc mở từ thư viện/trang chủ.
- **Không có camera vẫn chơi được:** bấm chuột, chạm màn hình tương tác, phím 1–4 hoặc A–D.
- Chống chọn nhầm: lướt tay qua không tính; câu mới hiện ra mà tay còn nằm trên bóng thì phải đưa tay ra ngoài trước.
- Riêng tư: camera chỉ dùng để tìm vị trí đầu ngón tay; không nhận diện danh tính, không lưu, không gửi hình. Rời trò chơi là camera tắt.
- Lần đầu cần Internet để tải bộ nhận diện bàn tay (7,8 MB), sau đó dùng offline; hoặc chạy `TAI-BO-NHAN-DIEN-CAMERA.cmd` (đã thêm tệp bàn tay; tệp .cmd này vẫn chưa được chạy thử).
- “Lật mảnh ghép” đã gỡ khỏi thư viện và khỏi danh sách “Chơi ngay” trong Kho. Mã cũ của trò vẫn nằm trong `index.html` nhưng không còn lối vào.
- Mã: `app/bong-bay.js`, `app/ban-tay-camera.js`.

### 3) Trang chủ thiết kế lại
- Bỏ các ký hiệu cờ vua và ký tự có sẵn; thay bằng **bộ 11 biểu tượng tự vẽ (SVG)**, mỗi chức năng một màu.
- Ba việc dùng nhiều nhất trong tiết học thành ô lớn: Vòng quay kết nối, Trò chơi học tập, Chia nhóm. Bốn ô nhỏ: Kho câu hỏi, Thi đua, AI tạo câu hỏi, Nốt nhạc vui.
- Cột phải: lớp đang chọn (số học sinh, số bộ và số câu trong Kho, lấy từ dữ liệu thật) và mục “Chơi bằng camera”.
- Bỏ dải tiêu đề lặp lại tên ứng dụng (ảnh bìa đã có).
- Mã: `app/trang-chu.js`. Các phần tử cũ được giữ lại và ẩn đi để phần mã cũ vẫn cập nhật bình thường.

### Kiểm thử bản 1.5
- Trong môi trường của trợ lý: Bóng bay tri thức **50/50** (`kiem-thu/bong-bay-results.json`, camera dùng điểm ngón tay giả lập); trang chủ và nhạc nền **40/40** (`kiem-thu/trang-chu-nhac-nen-results.json`); chạy lại Kho 70/70, Quiz 43/43, Kéo co 44/44, Ai nhanh hơn 47/47 và 25/25, Vòng quay 63/63, toàn màn hình 52/52.
- Trên máy thầy (qua khung trình duyệt của Claude): bộ nhận diện bàn tay thật tải được và tìm đúng 2 bàn tay trong ảnh mẫu, cả GPU lẫn CPU.
- **Chưa thử:** camera thật với học sinh thật ở khoảng cách lớp học; loa thật.

## 0-4. Cập nhật 1.4 (11 giờ 30 sáng 11/10/2026)

### Ai nhanh hơn: tương tác trực tiếp, tự chấm, tự chuyển câu
- **Chuông tự mở** khoảng 1 giây sau khi câu hỏi hiện (trước đây giáo viên phải bấm “Mở chuông” ở từng câu).
- **Giành quyền bằng hai cách:** bấm phím của đội (Q, P, Z, M như cũ) hoặc **chạm/bấm vào thẻ đội** trên màn hình. Đội bấm đầu tiên được trả lời.
- **Trả lời:** đội giành quyền chạm vào một đáp án (hoặc phím 1–4). **Ứng dụng tự chấm**: đúng thì tô xanh, cộng điểm; sai thì tô đỏ, đội đó mất quyền ở câu này và **chuông tự mở lại** cho đội còn lại.
- **Tự chuyển câu** sau 3 giây (đổi được 2/3/5/8 giây), có đếm ngược; bấm “Câu tiếp theo”, phím N hoặc Enter để chuyển ngay.
- Mọi đội đều sai, hết 15 giây trả lời, hoặc **không đội nào bấm chuông trong 20 giây** (đổi được): hiện đáp án đúng rồi tự chuyển câu. Giáo viên bấm N khi chưa ai trả lời để bỏ qua câu.
- Hết bộ câu hỏi: tự công bố đội thắng (hoặc hòa).
- Câu hỏi mở (không có phương án): giáo viên bấm ✓ Đúng / ✗ Sai, sau đó vẫn tự chuyển câu.
- Thiết lập có mục **“Chấm điểm”**: “Tự chấm, tự chuyển câu” (mặc định) hoặc “Giáo viên chấm tay” (cách chơi cũ).
- **Sửa lỗi cũ:** ở màn thiết lập, gõ phím nào cũng bị chặn nên không sửa được tên đội và phím chuông; bấm phím khi đội khác đang trả lời bị tính nhầm là “bấm sớm”; phím Esc làm ẩn câu hỏi.
- Màn chơi gọn lại để thẻ đội, câu hỏi và 4 đáp án nằm trong một màn hình 1366×768; chữ đáp án to hơn.
- Kiểm thử: **47/47 đạt** (`kiem-thu/ai-nhanh-hon-tu-cham-results.json`), nhạc nền 25/25; chạy lại Kéo co 44/44, Quiz 43/43, Kho 70/70, Vòng quay 63/63, toàn màn hình 52/52. Chưa thử trên màn hình cảm ứng thật.

## 0-3. Cập nhật 1.3 (11 giờ sáng 11/10/2026)

### Ai nhanh hơn: nhạc nền
- Dùng tệp thầy gửi **“nhạc nền video giai điệu trong vui nhộn lặp lại nhiều lần”**, lưu trong ứng dụng thành `app/assets/audio/ai-nhanh-hon.mp3` (chạy offline).
- Lý do chọn (đo bằng máy, trợ lý không nghe được nhạc): bản này đúng 120 nhịp/phút và lặp lại chính xác sau mỗi 4 giây, không có khoảng lặng ở đầu, âm lượng đều. Hai bản còn lại (“bốc thăm trúng thưởng”, “vui vẻ nghịch ngợm”) có 0,7 giây im lặng ở cuối nên phát lặp sẽ hở tiếng.
- Nhạc phát lặp đoạn 1 s → 13 s nên chỗ nối liền mạch, không giật nhịp.
- Nhạc phát khi vào trận; dừng khi tạm dừng, khi kết thúc, khi về thư viện hoặc rời màn hình trò chơi.
- Màn chơi có nút **“🎵 Nhạc nền”** và **“🔊 Tiếng”**; màn thiết lập có ô bật/tắt và thanh âm lượng riêng cho nhạc (mặc định 30%).
- Tiếng chuông và hiệu ứng bật sẵn, to hơn (trước đây mặc định tắt và rất nhỏ).
- Sửa kèm: sau khi lưu thiết lập, các ô chọn (số đội, thời gian…) hiện đúng giá trị đã lưu thay vì quay về mặc định.
- Kiểm thử: **25/25 đạt** (`kiem-thu/ai-nhanh-hon-results.json`); chạy lại Kéo co 44/44, Quiz 43/43, Kho 70/70, Vòng quay 63/63, toàn màn hình 52/52. Chưa nghe bằng loa thật.

## 0a. Cập nhật 1.2 (10 giờ sáng 11/10/2026)

### Vòng quay kết nối: bố cục hai cột
- **Bên trái chỉ còn vòng quay**, luôn nằm trọn trong màn hình và to hơn trước (ở màn 1366×768 toàn màn hình: 684 px thay cho 538 px).
- **Toàn bộ thẻ và nút nằm ở cột phải:** thẻ “Gọi tên vui” / “Nhiệm vụ bất ngờ”, nút ⚙ Kho nhiệm vụ, nút “QUAY NGAY”, số học sinh, “Âm thanh”, “Toàn màn hình”, “Kết quả gần đây”, “Bắt đầu lượt mới”, “Làm mới”.
- **Toàn màn hình không còn bị che:** trước đây nút “QUAY NGAY” và dòng số học sinh rơi ra ngoài mép dưới, cột kết quả bị ẩn. Nay cột phải vẫn hiện đầy đủ, trang không phải cuộn.
- Nút QUAY ở tâm vòng quay vẫn dùng được (tiện khi chạm trên màn hình tương tác).
- Chỉ sắp xếp lại giao diện; cách quay, cách chọn, dữ liệu học sinh và âm thanh giữ nguyên.

### Toàn màn hình cho mọi trò chơi
- Mọi trò trong mục Hoạt động (Kéo co, Hộp quà bí mật, Ai nhanh hơn, Quiz Nghiêng Đầu, Chinh phục tri thức, Lật mảnh ghép, Đường đua, Ống kính) đều có nút **“⛶ Toàn màn hình”** ở cả màn thiết lập lẫn màn đang chơi.
- Khi bật: ẩn thanh bên và thanh chọn lớp, trò chơi rộng hết màn hình. Hộp thiết lập và thông báo vẫn hiện bình thường.
- Thoát: bấm lại nút, nhấn Esc, hoặc rời trò chơi.

### Kiểm thử bản 1.2 (Chromium trong môi trường của trợ lý, ba cỡ màn 1366×768, 1657×1000, 1920×1080)
- Vòng quay: **63/63 đạt** (`kiem-thu/vong-quay-results.json`). Toàn màn hình trò chơi: **52/52 đạt** (`kiem-thu/toan-man-hinh-results.json`).
- Chạy lại: Kéo co 44/44, Quiz 43/43, Kho 70/70.

## 0b. Cập nhật 1.1 (9 giờ sáng 11/10/2026)

Sửa theo góp ý của thầy sau khi thử. Lưu ý: bản thầy đã thử ở địa chỉ `http://127.0.0.1:8778/` là bản cũ Chặng 7; bản hợp nhất chạy ở `http://127.0.0.1:8780/`.

### Kéo co kiến thức
- **Tự chấm:** đội đến lượt bấm một đáp án (hoặc phím 1–4, A–D), ứng dụng chấm ngay: đáp án đúng tô xanh, đáp án chọn sai tô đỏ, dây tự kéo.
- **Tự chuyển câu** sau 3 giây (đổi được 2/3/5/8 giây), có đếm ngược; bấm “Câu tiếp theo” hoặc Enter để chuyển ngay. Hết giờ cũng tự chấm sai và tự chuyển.
- **Nhạc nền** phát khi vào trận, dừng khi tạm dừng, khi thắng hoặc khi rời màn hình trò chơi; có nút “🎵 Nhạc nền” và “🔊 Tiếng” ngay trên màn chơi. Nhạc dùng tệp nhạc nền của ứng dụng (tệp thầy đã chọn trong phần âm thanh của Vòng quay, nếu có), chạy offline.
- Tiếng hiệu ứng bật sẵn và to hơn (trước đây mặc định tắt và rất nhỏ).
- Đồng hồ đếm riêng cho từng câu (trước đây đếm theo cả trận nên câu sau bị thiếu giờ) và dừng thật khi tạm dừng.
- Câu hỏi mở (không có phương án): giáo viên bấm ✓ Đúng / ✗ Sai, sau đó vẫn tự chuyển câu.
- Hết bộ câu hỏi: đội đang dẫn thắng; hòa thì báo hòa (trước đây màn hình bị treo ở câu đầu).
- “Trả lời sai → Đội bạn được trả lời”: đội kia được trả lời chính câu đó một lần.
- Vẫn có chế độ “Giáo viên chấm tay” trong thiết lập. Bấm “Bắt đầu trận” tự lưu thiết lập đang chọn.
- Màn chơi gọn lại để câu hỏi và 4 đáp án nằm trong một màn hình 1366×768; chữ đáp án to hơn.

### Quiz Nghiêng Đầu
- **Camera tự bật khi bấm “▶ Bắt đầu”** (bản 1.0 phải bấm thêm nút “📷 Bật camera” nên dễ tưởng là chưa có camera). Lần đầu Chrome hỏi quyền dùng camera: chọn Cho phép.
- Vòng đo góc nghiêng không còn phụ thuộc việc cửa sổ đang được vẽ, nên không bị đứng khi cửa sổ bị che.
- **Đã thử trên chính máy của thầy (qua khung trình duyệt của Claude, 11/10):** bộ nhận diện MediaPipe thật tải được từ Internet (khoảng 10 giây lần đầu), chạy được cả GPU lẫn CPU; với ảnh chân dung mẫu xoay ±20° đo được −19,2° / +20,6°; chơi thử 3 câu bằng “camera giả” (ảnh chân dung xoay): nghiêng phải → ghi nhận ĐÚNG, nghiêng trái → ghi nhận SAI, về giữa → tự sang câu, nghiêng thoáng qua → bỏ qua. **Chưa thử với webcam thật và người thật.**

### Kho câu hỏi
- Thêm nút **“📄 Nhập từ tệp”** cạnh “＋ Thêm câu hỏi” để vào thẳng phần nhập bằng tệp (Word, Excel, CSV, TXT, JSON). Hai nút mở cùng một hộp thoại.
- Câu hỏi mở đưa vào trò chơi nay mang theo đáp án gợi ý.

### Kiểm thử bản 1.1 (trình duyệt Chromium trong môi trường của trợ lý)
- Kéo co: **44/44 đạt** (`kiem-thu/tug-results.json`).
- Chạy lại toàn bộ: Kho 70/70, Quiz 43/43, định dạng tệp 10/10 (PDF vẫn chưa hỗ trợ).
- Chưa kiểm: nghe nhạc bằng loa thật; camera thật (như mục 5).

## 1. Cách mở

1. Bấm đúp **`MO-HOC-MA-VUI.cmd`** trong thư mục này.
2. Chrome mở `http://127.0.0.1:8780/` bằng hồ sơ riêng `profile-BAN-CHINH`. Góc dưới phải hiện `HMV-BAN-CHINH-2.1-20261011`.
3. Lần chạy đầu, bộ khởi chạy tự chép `node.exe` (91 MB) từ một thư mục bản cũ nằm cạnh vào `runtime\`. Vì vậy **hãy chạy bản chính ít nhất một lần trước khi xóa các thư mục cũ.**

Bản chính dùng cổng và hồ sơ riêng nên **không đụng dữ liệu lớp thật** (danh sách học sinh, clip, âm thanh) ở cổng 8765.

## 2. Những gì đã làm

### Quiz Nghiêng Đầu
- **Nghiêng TRÁI = SAI, nghiêng PHẢI = ĐÚNG.** Thẻ SAI luôn ở bên trái, thẻ ĐÚNG bên phải; chấm điểm theo đúng quy ước này.
- **Camera nhận diện góc nghiêng của đầu** (góc giữa hai đuôi mắt, không dựa vào vị trí khuôn mặt): tự hiệu chỉnh tư thế thẳng, có nút Hiệu chỉnh lại, ngưỡng nghiêng 8–30°, thời gian giữ 0,6–1,2 giây.
- Trạng thái hiển thị: Đang tìm khuôn mặt → Đã nhận diện → Nghiêng trái / Nghiêng phải → Đã ghi nhận đáp án.
- Không có khuôn mặt hoặc có từ hai khuôn mặt thì không ghi nhận. Nghiêng thoáng qua thì hủy. Đã ghi nhận rồi thì phải đưa đầu về giữa mới sang câu tiếp (chống chọn lặp).
- Thoát trò chơi hoặc chuyển sang màn hình khác thì camera tắt hẳn và bộ nhận diện được giải phóng. Không lưu, không gửi hình ảnh.
- **Phím ← / → và chạm vào thẻ luôn dùng được**; Enter để sang câu.
- Quiz lấy câu từ bộ đã chọn trong Kho (trước đây chỉ đọc nguồn cũ và rơi về câu mẫu cứng). Hộp thiết lập gom về một trang; tiêu đề không còn chữ trắng trên nền trắng.

### Kho câu hỏi
- **Một hộp thoại thêm câu hỏi duy nhất**, mở bằng nút “＋ Thêm câu hỏi” (dán, tải tệp, nhập từng câu) hoặc nút “📄 Nhập từ tệp” (từ bản 1.1). Đã bỏ các nút trùng chức năng của bản cũ (“Tạo bộ”, “Nhập thông minh”, “Dùng cho trò chơi”).
- **Phân loại theo 7 dạng**, hiện thành hàng thẻ kèm số câu: A–B–C–D · Đúng/Sai · Nhiều đáp án · Điền khuyết · Trả lời ngắn · Ghép đôi · Câu hỏi mở. Bấm một thẻ để lọc.
- **Tự phân loại khi nhập:** bảng xem trước ghi “Tự phân loại: A–B–C–D: 12 · Đúng/Sai: 8 …”; tự gắn lớp và năm học theo lớp đang chọn.
- Mỗi bộ có **Chơi ngay** (vào thẳng trò chơi tương thích), **Luyện tập**, **Xem**, và menu ⋯ (Sửa, Sao chép, Xuất dữ liệu, Xóa).
- **Luyện tập (mới):** làm được cả 7 dạng ngay trong Kho, chấm tự động, hiện đáp án. Nhờ vậy các dạng chưa có trò chơi nhận vẫn dùng được ngay.
- So trùng khi nhập: giữ nguyên dấu phép tính (“25 + 15” khác “25 − 15”); không so với bộ mẫu để bộ của thầy luôn được nhập đủ câu.
- Kho chia hai nhóm: “Bộ câu hỏi của tôi” và “Bộ câu hỏi mẫu”.

### Bộ câu hỏi mẫu Toán lớp 1–5
7 bộ × 20 câu = **140 câu**, mỗi bộ một dạng, mỗi lớp 4 câu. Nạp sẵn ở lần chạy đầu. Xóa rồi thì không tự nạp lại; có nút “Nạp bộ câu hỏi mẫu”.

| Bộ | Dạng | Dùng được ở |
|---|---|---|
| Mẫu 1 | A–B–C–D | 6 trò chơi + Luyện tập |
| Mẫu 2 | Đúng/Sai | 6 trò chơi (có Quiz Nghiêng Đầu) + Luyện tập |
| Mẫu 3 | Nhiều đáp án | Luyện tập |
| Mẫu 4 | Điền khuyết | Luyện tập |
| Mẫu 5 | Trả lời ngắn | Luyện tập |
| Mẫu 6 | Ghép đôi | Luyện tập |
| Mẫu 7 | Câu hỏi mở | 5 trò chơi theo đội (giáo viên chấm) + Luyện tập |

Đáp án của 120 câu có đáp án duy nhất đã được tính lại độc lập bằng máy (229 phép kiểm, 0 lỗi). 20 câu hỏi mở chỉ có gợi ý cho giáo viên. Thầy nên đọc lướt nội dung trước khi dùng với học sinh.

## 3. Camera: việc cần làm một lần

Môi trường tôi làm việc bị chặn mạng ngoài nên **không đóng gói sẵn được bộ nhận diện khuôn mặt MediaPipe**. Thầy chọn một trong hai cách:

- **Cách 1 (nên dùng):** khi máy có Internet, bấm đúp **`TAI-BO-NHAN-DIEN-CAMERA.cmd`**. Tệp này tải 4 tệp từ nguồn chính thức (thư viện `@mediapipe/tasks-vision` 0.10.14 qua jsDelivr và mô hình `face_landmarker.task` từ máy chủ của Google) vào `app\vendor\mediapipe`. Sau đó camera chạy hoàn toàn offline.
- **Cách 2:** không làm gì. Lần đầu bật camera khi có Internet, ứng dụng tự tải và lưu lại trong hồ sơ Chrome để dùng offline.

Chưa có bộ nhận diện thì Quiz báo rõ lý do, tự tắt camera và vẫn chơi được bằng phím/chạm.

## 4. Kết quả kiểm thử

Môi trường: Chromium 141 không giao diện (Playwright 1.56) trên Linux, chạy đúng mã trong `app\` qua `server.cjs`, mỗi bài một hồ sơ trình duyệt mới.

| Bộ kiểm thử | Kết quả | Tệp kết quả |
|---|---|---|
| Quiz Nghiêng Đầu | **42/42 PASS** | `kiem-thu/quiz-results.json` |
| Kho câu hỏi, Luyện tập, Chơi ngay, offline, bố cục | **70/70 PASS** | `kiem-thu/kho-results.json` |
| Định dạng tệp (TXT, CSV, JSON, XLSX, DOCX, 5 kiểu trình bày Word) | **10/10 PASS**, PDF bị từ chối rõ ràng | `kiem-thu/formats-results.json` |
| Đáp án 140 câu mẫu | **229 phép kiểm, 0 lỗi** | `kiem-thu/verify-demo-result.json` |
| Ba bài kiểm tra sẵn có của Codex (cú pháp, bộ phân tích 100/100, đọc tệp) | PASS | — |

Một số điểm đã kiểm:
- Quiz: phím và chạm, trái = SAI/phải = ĐÚNG, chấm điểm, câu cuối, kết thúc, chơi lại, thoát.
- Camera (dùng **điểm mốc khuôn mặt giả lập**): không mặt, hai mặt, nghiêng thoáng qua, giữ nghiêng, chống lặp, tự sang câu, hiệu chỉnh ở tư thế lệch, dưới ngưỡng, tắt camera khi thoát và khi đổi màn hình, không có bộ nhận diện.
- Luyện tập: làm trọn cả 7 bộ mẫu theo đáp án → 20/20 mỗi bộ; trả lời sai; bỏ qua.
- Chơi ngay: bộ A–B–C–D vào thẳng 6 trò; bộ Đúng/Sai vào thẳng 5 trò và Quiz; Lật mảnh ghép chơi trọn một vòng.
- Ngắt mạng: tải lại, mở Kho, đọc tệp Word, Luyện tập, Đường đua.
- Bố cục 1366×768 và 1920×1080.

## 5. CHƯA KIỂM THỬ

- **MediaPipe thật với webcam thật.** Phần xử lý nghiêng đầu đã kiểm bằng dữ liệu giả lập; việc nạp thư viện thật, độ chính xác, ánh sáng, khoảng cách chỉ kiểm được trên máy thầy. Địa chỉ tải và số phiên bản 0.10.14 tôi viết theo tài liệu MediaPipe, chưa tải thử được.
- **Hai tệp `.ps1` (khởi chạy và tải bộ nhận diện).** Tôi không chạy được PowerShell. Bộ khởi chạy viết theo đúng mẫu `KHOI-DONG-THU.ps1` đã chạy trên máy thầy, thêm bước chép `node.exe`.
- Chrome trên Windows của máy thầy; ngắt Wi-Fi thật; loa; máy chiếu.
- Chơi trọn ván Kéo co, Hộp quà, Ai nhanh hơn, Đường đua, Chinh phục tri thức (mới kiểm vào chơi và câu đầu).
- Vòng quay kết nối, Nốt nhạc vui, Thi đua, Lớp học: không sửa, chỉ kiểm mở màn hình không lỗi.

## 6. Tồn tại

1. Các trò chơi chỉ nhận A–B–C–D, Đúng/Sai và câu hỏi mở. Nhiều đáp án, Điền khuyết, Trả lời ngắn, Ghép đôi dùng ở Luyện tập.
2. Số câu tối thiểu của trò chơi: Lật mảnh ghép 9, Hộp quà 8, Đường đua 10, Chinh phục tri thức 3/5/10. Bộ ít câu hơn sẽ dừng ở màn thiết lập kèm thông báo.
3. Trò chơi ghi nhớ bộ đã chọn cho lần mở sau.
4. Trong màn thiết lập của từng trò chơi vẫn còn bảng “Nguồn câu hỏi” và nút “⚙ Câu hỏi” của bản cũ. Tôi chưa gộp hai chỗ này vì chạm vào mã của từng trò.
5. PDF chưa đọc được.
6. Dữ liệu thầy nhập ở các bản thử (ví dụ hai bộ “Bộ nhập Chặng 7” ở cổng 8778) nằm trong hồ sơ Chrome của bản thử đó, không tự sang bản chính. Muốn chuyển: mở bản cũ → Kho → ⋯ → Xuất dữ liệu, rồi ở bản chính bấm ＋ Thêm câu hỏi → Tải tệp.
7. Mã nguồn ở thư mục gốc của kho Git (`index.html` ngoài cùng) chưa được cập nhật theo bản chính. Không commit, push hay deploy.

## 7. Dọn các bản cũ (thầy tự làm, tôi không xóa được)

Chỉ xóa **sau khi** đã chạy bản chính một lần và nghiệm thu xong.

| Thư mục / tệp | Đề nghị |
|---|---|
| `HOC-MA-VUI-BAN-CHINH` | **Giữ – bản chính** |
| `TRINH-DIEN-11-10-2026`, `HOC-MA-VUI-05B-WINDOWS-X64*.zip` | Giữ: bản 05B ổn định, gắn với dữ liệu lớp thật ở cổng 8765 |
| `TRINH-DIEN-09-11-10-2026` | Giữ đến hết ngày hội (bản trình diễn 09) |
| `TRINH-DIEN-10-CHANG-1`, `-2`, `-2B`, `-2C`, `-5`, `-6`, `-7`, `-7A`, `-7B` | Xóa được: nội dung đã nằm trong bản chính |
| `BAN-CHAY-THU-06-07-B`, `BAN-CHAY-THU-08-R`, `BAN-CHAY-THU-08-R1` | Xóa được |
| `qa-*`, các tệp `qa-c5-*`, `qa-c6-*` ở thư mục gốc | Xóa được nếu không cần giữ bằng chứng kiểm thử cũ |

Lưu ý: mỗi thư mục bản thử chứa hồ sơ Chrome riêng (`profile-…`). Xóa thư mục là mất dữ liệu đã nhập trong bản thử đó.

## 8. Việc thầy cần nghiệm thu

1. Bấm đúp `MO-HOC-MA-VUI.cmd`; kiểm tra nhãn `HMV-BAN-CHINH-2.1-20261011`.
2. **Kho câu hỏi:** thấy 7 bộ mẫu và hàng thẻ 7 dạng. Bấm **Luyện tập** ở vài bộ.
3. Bấm **＋ Thêm câu hỏi → Tải tệp**, chọn tệp Word 20 câu Đúng/Sai của thầy. Mong đợi: “Nhận 20 · hợp lệ 20 — Tự phân loại: Đúng/Sai: 20”.
4. **Chơi ngay** bộ Mẫu 2 → Quiz Nghiêng Đầu → Bắt đầu. Thử phím ← / →.
5. Chạy `TAI-BO-NHAN-DIEN-CAMERA.cmd` (có Internet), mở lại Quiz, bấm **Bật camera**, giữ đầu thẳng 1 giây rồi nghiêng trái/phải.
6. Thử trên loa và máy chiếu.

## 9. Tệp trong thư mục này

| Tệp | Vai trò |
|---|---|
| `MO-HOC-MA-VUI.cmd` / `.ps1` | Bộ khởi chạy duy nhất |
| `TAI-BO-NHAN-DIEN-CAMERA.cmd` / `.ps1` | Tải bộ nhận diện khuôn mặt (một lần) |
| `server.cjs` | Máy chủ cục bộ, cổng 8780 |
| `app\index.html` | Ứng dụng; phần Quiz Nghiêng Đầu đã viết lại |
| `app\kho-cau-hoi.js`, `app\ban-chinh.css` | Kho câu hỏi mới, Luyện tập (thay `question-bank-stage7b.*`) |
| `app\bo-cau-hoi-mau.js` | 140 câu hỏi mẫu |
| `app\quiz-camera.js` | Đo góc nghiêng bằng MediaPipe |
| `app\question-bank-stage7.js` | Hộp Thêm câu hỏi và bộ phân tích (đã sửa so trùng) |
| `app\question-quick-stage6.js` | Nối bộ câu hỏi với trò chơi |
| `app\sw.js` | Chạy offline; không còn lưu nhầm lỗi 404 |
| `kiem-thu\` | Kịch bản và kết quả kiểm thử, ảnh chụp |
| `SHA256SUMS.txt` | Mã băm các tệp |

Đã bỏ khỏi bản chính: `question-bank-stage7b.js`, `question-bank-stage7b.css`, `question-quick-stage7.js` (tệp không còn được nạp).
