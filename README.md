# HỌC MÀ VUI · Trường Tiểu học Trần Văn Ơn

**Bản đang dùng: HỌC MÀ VUI – BẢN CHÍNH 2.71** (05/12/2026), nằm trong thư mục [`HOC-MA-VUI-BAN-CHINH/`](HOC-MA-VUI-BAN-CHINH/). Số bản chuẩn là số trong `HOC-MA-VUI-BAN-CHINH/app/sw.js`.

- **Trang web:** https://giao-vien-chu-nhiem.vercel.app – Vercel phát thư mục `HOC-MA-VUI-BAN-CHINH/app` (xem `vercel.json`). Mỗi lần nhánh `main` có thay đổi, Vercel tự cập nhật cho cả trường.
- **Bản trên web** chạy trò chơi, Kho câu hỏi, camera, âm thanh. Từ bản 2.10, Trợ lý AI chạy được trên web nếu mỗi người tự dán khóa Gemini của mình; khóa chỉ nằm trong trình duyệt của người đó.
- **Bản cài trên máy** mở bằng `MO-HOC-MA-VUI.cmd`, cần thêm thư mục `runtime` chứa `node.exe` (không nằm trong kho này).
- **Dữ liệu lớp học** (học sinh, câu hỏi, điểm) lưu trong trình duyệt của từng máy, không đưa lên GitHub hay Vercel. Khi dùng Đồng bộ bằng mã QR (2.70), dữ liệu được mã hóa trên máy trước khi gửi qua Supabase.
- **Không đưa khóa Gemini lên kho này.** Thư mục `CAI-DAT-AI/` đã nằm trong `.gitignore`.

Tài liệu của dự án:

- [`SPEC.md`](SPEC.md): bản đặc tả, các luật không được phá. Đọc trước khi sửa app.
- [`ROADMAP.md`](ROADMAP.md): lộ trình phát triển, việc đã xong, việc còn lại.
- [`CHANGELOG.md`](CHANGELOG.md): mỗi bản đã sửa gì.
- [`AGENTS.md`](AGENTS.md): luật làm việc cho AI (Codex, Claude).
- Ghi chú kỹ thuật chi tiết từng bản: [`HOC-MA-VUI-BAN-CHINH/DOC-TRUOC.md`](HOC-MA-VUI-BAN-CHINH/DOC-TRUOC.md).

Kiểm thử tự động nằm trong `HOC-MA-VUI-BAN-CHINH/kiem-thu/`. Cần Node.js 22 trở lên. Lần đầu chạy `npm install` rồi `npx playwright install chromium`; sau đó mỗi lần kiểm tra chỉ cần:

```
npm test
```

Lệnh này chạy 8 bài đang dùng, in bảng tổng hợp (bản 2.71: 8/8 đạt). `npm run test:tat-ca` chạy thêm các bài cũ, nhiều bài cũ còn báo lỗi vì ghi số trò chơi của bản trước. Các bài dùng máy chủ giả, không gọi dịch vụ thật.

Bản đầu tiên "GIÁO VIÊN CHỦ NHIỆM V1.0" (tháng 8/2026) đã chuyển vào [`luu-tru/ban-v1/`](luu-tru/ban-v1/), mô tả ở [`luu-tru/ban-v1/GIOI-THIEU-V1.md`](luu-tru/ban-v1/GIOI-THIEU-V1.md).

Giấy phép: xem [`LICENSE`](LICENSE). Quyền riêng tư và dữ liệu học sinh: xem [`QUYEN-RIENG-TU.md`](QUYEN-RIENG-TU.md).
