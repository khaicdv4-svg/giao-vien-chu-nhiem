# Lộ trình phát triển Học mà vui

Học mà vui là dự án dài hạn, cả trường đang dùng. Làm theo thứ tự giai đoạn, giữ bản đang chạy ổn rồi mới thêm phần lớn.
Luật chung xem `SPEC.md`. Đánh dấu `[x]` khi việc đã lên bản cả trường dùng (nhánh `main` của repo `giao-vien-chu-nhiem`) hoặc đã gộp vào nhánh làm việc của bản nâng cấp. AI làm xong việc nào thì đánh dấu ngay trong file này.

File có ở hai repo: `giao-vien-chu-nhiem` (bản cả trường dùng) và `hoc-ma-vui-nang-cap` (bản nâng cấp). Sửa bên nào thì chép sang bên kia cho hai bản giống nhau.

Cập nhật lần cuối: 30/12/2026, bản 2.90 (đang thử).

## Giai đoạn 1: Bản web cả trường dùng (đang chạy)

Đã có:

- [x] Phát cho toàn bộ giáo viên trong trường dùng (22/10/2026)
- [x] Gọi tên, vòng quay, chia nhóm, điểm danh, thi đua theo tổ
- [x] Kho câu hỏi: nhập Word, Excel, TXT, CSV, JSON; thêm câu vào bộ có sẵn (2.68)
- [x] Trò chơi dùng câu hỏi trong Kho, có Chế độ giấy quét thẻ A, B, C, D bằng điện thoại (2.44 đến 2.65)
- [x] Trò chơi mới Bảng con thông minh: học sinh viết bảng con, điện thoại chụp gửi lên máy chiếu (2.66, 2.67)
- [x] Danh sách trò chơi dùng chung: thêm trò mới chỉ cần khai báo một chỗ (2.71)
- [x] Trợ lý AI trên bản web, mỗi người tự dán khóa Gemini của mình (2.10)
- [x] Lấy bài từ PPCT Hub làm nguồn soạn câu hỏi, đăng nhập bằng Gmail giáo viên, tổ trưởng duyệt Gmail (2.46 đến 2.55)
- [x] Đồng bộ máy tính và điện thoại bằng mã QR, dữ liệu mã hóa trên máy (05/12/2026)
- [x] Đưa thẻ Đồng bộ ra cuối Trang chủ, cạnh mã QR của app (08/12/2026)
- [x] Đồng bộ các máy dễ dùng: mục ở menu trái, mã 12 chữ số, ô nhập mã luôn hiện (2.85)
- [x] Đếm lượt dùng app theo ngày, ẩn danh (2.63)
- [x] Điện thoại: xếp gọn nút và thẻ lọc (2.69)
- [x] Danh sách học sinh lưu riêng từng lớp, không mất khi mở lại app; chọn được 5–6 nhóm/đội (2.73)
- [x] Bảng con thông minh: tạo câu hỏi nhanh ngay trong trò chơi (gõ tay hoặc AI soạn), chơi ngay, lưu vào Kho (2.74)
- [x] Mọi trò chơi dùng Kho: tạo câu hỏi nhanh (gõ tay hoặc AI soạn) ở nút ⚙ Câu hỏi, chơi ngay, lưu Kho tùy chọn (2.75)
- [x] Hộp ⚙ Câu hỏi gọn lại (bỏ trùng Lớp/Môn), chọn tiết từ PPCT Hub cho AI soạn câu hỏi trong trò chơi (2.77)
- [x] Hỗ trợ giáo viên Tiếng Anh: AI soạn câu theo Global Success, đọc to giọng Anh, Bảng con chấm chính tả, bộ mẫu lớp 3–5 (2.76)
- [x] Nút "💾 Lưu danh sách" ở trang Lớp học, danh sách mới thay 32 tên mẫu, trò chơi dùng ngay (2.78)
- [x] Kho câu hỏi: nút Nhập từ tệp và Xuất ra tệp đặt cạnh nhau; tệp xuất nhập lại được; câu cùng đề bài khác phương án không còn bị coi là trùng (2.79)
- [x] Thanh bên trái vừa chiều cao màn hình, nút Cập nhật và Cài đặt luôn thấy (2.80)
- [x] Thêm câu hỏi: bấm lưu là tự phân tích và lưu, không bắt buộc bấm Phân tích trước (2.81)
- [x] Lớp 1–3 được câu trắc nghiệm 3 phương án A, B, C, dùng được trong trò chơi (2.82)
- [x] Xuất / Nhập toàn bộ dữ liệu (mọi lớp, học sinh, Kho câu hỏi) bằng một tệp, gộp hoặc thay thế, có hoàn tác (2.83)
- [x] Giáo viên xóa bộ câu hỏi có sẵn (bộ mẫu), Dọn Kho nhiều bộ, hoàn tác, khôi phục bộ mẫu, xóa từng câu; danh sách đã xóa đi theo đồng bộ (2.84)
- [x] Mục Video Toán: AI dựng video tóm tắt đề toán có lời văn, chung API key, lưu theo lớp, tải MP4 (2.87)
- [x] Đồng bộ an toàn: chọn chiều, hỏi trước khi xóa, giữ bản sao và lấy lại được (2.88)
- [x] Mục Đồng hồ: đếm ngược, đếm xuôi, nhạc nền và chuông tùy chọn, phóng to để chiếu (2.89)
- [ ] Đăng nhập Gmail để đồng bộ, có chế độ máy dùng chung (2.90): đã làm trên nhánh `claude/gmail`, chờ bật Google trên Supabase, thầy thử rồi mới gộp
- [ ] Trợ lý AI: thêm file PDF có chữ thì thẻ file bị ẩn (bài `nguon-file-tro-ly.cjs` chưa đạt)
- [ ] Giáo viên Tiếng Anh xem lại 30 câu mẫu và nghe thử giọng Anh trên máy thật

Còn phải làm:

- [x] Đưa `SPEC.md` và `ROADMAP.md` lên nhánh `main` của `giao-vien-chu-nhiem` (05/12/2026)
- [x] Thêm `AGENTS.md`, `CLAUDE.md`, `CHANGELOG.md` cho repo `giao-vien-chu-nhiem` (05/12/2026)
- [ ] Thống nhất số phiên bản: lấy số trong `sw.js` làm chuẩn. README đã sửa thành 2.71 (05/12/2026); đầu `DOC-TRUOC.md` vẫn ghi 2.15
- [x] Gom bản V1.0 cũ và các báo cáo QUALITY-AUDIT ở gốc repo vào `luu-tru/ban-v1/` (05/12/2026). Repo `hoc-ma-vui-nang-cap` vẫn còn `gd1-*.js`, `check-*.js` ở gốc
- [ ] Xóa 18 nhánh đã gộp vào `main` (thầy tự xóa trên GitHub; 5 nhánh chưa gộp thì giữ lại để xem xét)
- [ ] Nhắc giáo viên sao lưu dữ liệu ra file mỗi tháng
- [x] Lệnh `npm test` chạy một lần hết các bài đang dùng, 8/8 đạt (05/12/2026)
- [x] Thêm `QUYEN-RIENG-TU.md` và `LICENSE` (05/12/2026)
- [ ] Sửa các bài kiểm thử cũ còn ghi số trò chơi, số mã QR của bản trước (ví dụ `t-the-tro-choi` chờ 11 thẻ, app đã có 13; `t-qr` chờ 14 mã, app đã có 16), rồi đưa vào `npm test`
- [ ] Kiểm thử tự động cho những phần hay dùng nhất: thêm học sinh, Kho câu hỏi, sao lưu và khôi phục
- [ ] Cho GitHub tự chạy `npm test` mỗi khi có yêu cầu gộp (GitHub Actions)

## Giai đoạn 2: Ôn tập và Kiểm tra (bản nâng cấp, thí điểm lớp 4)

Làm ở repo `hoc-ma-vui-nang-cap`, nhánh `codex/on-tap-kiem-tra`. Kế hoạch chi tiết: `plans/on-tap-kiem-tra.md`.

- [x] Làm bài hai lượt, giới hạn số lần làm, in A4 (25/10/2026)
- [x] Thẻ Ôn tập và Kiểm tra trên trang chủ
- [x] Phát hành bài làm thành file HTML riêng cho học sinh, có mã QR
- [x] AI đọc đề Word, PDF: giữ đúng thứ tự câu, lấy hình từ đề gốc, báo câu thiếu (30 và 31/10/2026)
- [x] Ôn tập theo kho PPCT: chọn lớp, môn, bài hoặc mạch kiến thức; bài theo ma trận Phần I trắc nghiệm, Phần II tự luận, Mức 1, 2, 3 (19/11/2026)
- [x] Trả bài: kết quả từng câu, cách làm đúng, bài giải mẫu, thầy cô chấm và nhận xét tự luận (19/11/2026)
- [ ] Quyền quản trị bằng tài khoản Google: mới kiểm thử mô phỏng, chưa chạy trên dịch vụ thật
- [ ] Thầy dùng thử với một lớp 4 thật, ghi lại lỗi
- [ ] Đọc đề scan (ảnh chụp, PDF quét): thầy duyệt lại, không để máy đoán đáp án
- [ ] Đưa câu hỏi ôn tập vào từng trò chơi đang có mà không làm hỏng trò chơi
- [ ] Học sinh làm bài khi mất mạng, có mạng lại thì gửi bài lên, không bị trùng
- [ ] Nghiệm thu, rồi mới gộp sang bản cả trường dùng

## Giai đoạn 3: Mở rộng

- [ ] Kho học liệu số
- [ ] Ô Sinh hoạt chuyên môn trên trang chủ mở sang app sinh hoạt chuyên môn (chỉ là đường dẫn, app đó làm riêng)
- [ ] Đăng nhập chung với app sinh hoạt chuyên môn
- [ ] Thêm bộ câu hỏi mẫu cho các khối, các môn
- [ ] Nối với hệ thống quản lí học tập của trường khi trường cung cấp tài liệu và môi trường thử

## Việc cần thầy chốt

- `SPEC.md` ghi bản web không có AI, nhưng từ bản 2.10 bản web đã có Trợ lý AI dùng khóa tự dán. Sửa `SPEC.md` theo thực tế hay tắt AI trên web?
- `SPEC.md` ghi không sửa thẳng vào `main`, nhưng các bản 2.44 đến 2.71 đều lên thẳng `main`. Giữ cách làm hiện nay hay quay về sửa trên nhánh, thử bản Preview rồi mới gộp?
- Phần Ôn tập và Kiểm tra gộp vào bản cả trường dùng khi nào? Sau đó còn giữ hai repo riêng hay hợp nhất thành một?
