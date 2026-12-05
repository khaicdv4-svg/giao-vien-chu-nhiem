# Học mà vui (bản cả trường dùng): luật cho AI

Repo này là bản Học mà vui cả trường TH Trần Văn Ơn đang dùng: https://giao-vien-chu-nhiem.vercel.app. Nhánh `main` thay đổi là Vercel tự cập nhật cho mọi giáo viên, nên sửa gì cũng phải cẩn thận.

Đọc `SPEC.md` và `ROADMAP.md` trước khi sửa. Có chỗ nào trái với `SPEC.md` thì dừng lại, hỏi thầy Khái.

- Repo: `khaicdv4-svg/giao-vien-chu-nhiem`. Kiểm tra `git remote -v`, nhánh và `git status` trước mỗi phiên.
- Sửa trên nhánh riêng, mở yêu cầu gộp (pull request). Không tự gộp vào `main` khi thầy chưa đồng ý.
- Push thường. Không force push, không reset hard, không rebase nhánh của người khác.
- Bản nâng cấp (phần Ôn tập và Kiểm tra) nằm ở repo riêng `hoc-ma-vui-nang-cap`, nhánh `codex/on-tap-kiem-tra`. Không chép code qua lại giữa hai repo khi thầy chưa bảo.
- Code của app nằm trong `HOC-MA-VUI-BAN-CHINH/app`. Thư mục `luu-tru/` là các bản cũ, không sửa.
- Giữ kiến trúc hiện tại: HTML và JavaScript thuần, chạy không cần cài đặt, chạy được khi mất mạng. Không chuyển framework, không viết lại cả app.
- Mỗi lần sửa app phải nâng số bộ nhớ đệm trong `HOC-MA-VUI-BAN-CHINH/app/sw.js` (dạng `hmv-ban-chinh-x.xx-ten-ngan`). Số này là số phiên bản chuẩn của app.
- Không đổi tên, không xóa khóa lưu trữ cũ trong localStorage hay IndexedDB. Bản mới phải đọc được dữ liệu và file sao lưu của bản cũ.
- Không đưa khóa API, mật khẩu, dữ liệu học sinh vào repo. Kiểm thử dùng dữ liệu giả và máy chủ giả, không gọi Supabase hay Gemini thật.
- Sửa nhỏ, đúng chỗ. Tìm nguyên nhân rồi mới sửa. Sửa hai lần chưa được thì dừng, báo thầy kèm bằng chứng.
- Chạy `npm test` trước khi commit; phải đạt hết. Thêm bài kiểm thử cho tính năng mới và ghi tên bài vào danh sách `DANG_DUNG` trong `HOC-MA-VUI-BAN-CHINH/kiem-thu/chay-tat-ca.cjs`.
- Tính năng mới có gửi dữ liệu ra ngoài thì cập nhật `QUYEN-RIENG-TU.md`.
- Chữ trên màn hình bằng tiếng Việt, câu ngắn, giáo viên không rành công nghệ cũng hiểu. Xem được trên điện thoại (khoảng 390px) và máy chiếu.

Làm xong:

1. Ghi một mục vào `CHANGELOG.md` (số bản, ngày, đã sửa gì, viết cho giáo viên đọc hiểu) và ghi chú kỹ thuật vào `HOC-MA-VUI-BAN-CHINH/DOC-TRUOC.md`.
2. Đánh dấu việc đã xong trong `ROADMAP.md`.
3. Báo thầy ngắn: đã sửa gì, file nào, kiểm thử ra sao, còn gì chưa làm, link yêu cầu gộp.
