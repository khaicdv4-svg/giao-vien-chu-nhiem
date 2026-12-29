# SPEC - Học mà vui

Bản đặc tả của app Học mà vui. AI hay người nào sửa app cũng phải đọc file này trước. Có chỗ nào trái với file này thì dừng lại và hỏi thầy Khái, không tự quyết.

Người phụ trách: thầy Võ Việt Khái, thầy Lê Thanh Tùng (Trường TH Trần Văn Ơn).
Cập nhật lần cuối: 04/12/2026.

## 1. App để làm gì

Học mà vui là app giáo viên tiểu học mở trên lớp: gọi tên học sinh, chia nhóm, thi đua theo tổ và cho cả lớp chơi trò chơi ôn bài với câu hỏi trong Kho câu hỏi. Đây là sản phẩm đại diện cho Trường TH Trần Văn Ơn, đã mang đi Ngày hội Chuyển đổi số và đã phát cho toàn bộ giáo viên trong trường dùng từ 22/10/2026.

Tên app chỉ ghi "Học mà vui". Không thêm "Tổ chuyên môn 4" hay "ThayKhaiEdu" vào tên.

## 2. Ai dùng, dùng ở đâu

- Giáo viên các khối 1 đến 5 của trường, phần lớn không rành công nghệ. Mọi chữ trên màn hình phải dễ hiểu, không dùng từ kỹ thuật.
- Học sinh chỉ nhìn màn hình máy chiếu hoặc tivi, không tự thao tác (trừ phần Ôn tập và Kiểm tra đang làm).
- Thiết bị: máy tính lớp học nối máy chiếu, điện thoại của giáo viên. Mạng ở trường có lúc chập chờn, nên app phải chạy được khi không có mạng.

## 3. Các bản đang có

| Bản | Ở đâu | Ghi chú |
|---|---|---|
| Bản web cả trường dùng | https://giao-vien-chu-nhiem.vercel.app, repo `giao-vien-chu-nhiem`, thư mục `HOC-MA-VUI-BAN-CHINH/app` | Nhánh `main` thay đổi là Vercel tự cập nhật cho cả trường. Không có AI. |
| Bản cài trên máy thầy | Mở bằng `MO-HOC-MA-VUI.cmd` | Có thêm Trợ lý AI (Gemini). Khóa Gemini chỉ nằm trên máy. |
| Bản nâng cấp | Repo riêng `hoc-ma-vui-nang-cap`, nhánh `codex/on-tap-kiem-tra` | Đang làm phần Ôn tập và Kiểm tra. Chưa nối với Vercel, chưa phát hành. |

Chỉ giữ một bản hợp nhất cho mỗi loại. Không tạo thêm nhiều bản thử song song.

## 4. Tính năng chính

1. Trang chủ, chân trang có nhóm thực hiện và nút Giới thiệu dự án.
2. Lớp và học sinh: thêm, sửa, xóa, chuyển tổ, nhập danh sách từ TXT, CSV, DOCX, XLSX, xuất CSV.
3. Gọi tên vui: vòng quay, Nhiệm vụ bất ngờ, Tuỳ chọn học sinh (chọn ngầm, chỉ giáo viên biết). Ống kính may mắn.
4. Chia nhóm, điểm danh, thi đua theo tổ.
5. Kho câu hỏi: nhập từ DOCX, XLSX, TXT, CSV, JSON; sửa, lọc, xuất; có 140 câu mẫu. Nhập PDF hiện chưa làm được.
6. Trò chơi dùng câu hỏi trong Kho (12 trò): Kéo co kiến thức, Ai nhanh hơn, Đường đua kiến thức, Hộp quà bí mật, Lật mảnh ghép, Chinh phục tri thức, Bóng bay tri thức, Bình chọn ngón tay, Bàn tay phép thuật, Giơ tay giành quyền, Quiz Nghiêng Đầu, Chế độ giấy.
7. Luật trận đấu chung cho các trò có câu hỏi: kết thúc theo luật trò chơi, theo số câu hoặc theo thời gian; thời gian hiện đáp án, thời gian chuyển câu.
8. Âm thanh, nhạc nền chạy offline; bật tắt và chỉnh âm lượng trong cài đặt từng trò.
9. Cài đặt và dữ liệu: sao lưu toàn bộ ra file JSON, khôi phục từ file đó.
10. Trợ lý AI tạo câu hỏi: chỉ ở bản cài trên máy.
11. Video Toán: AI dựng video tóm tắt đề toán có lời văn, dùng khóa Gemini của từng thầy cô (thầy Khái yêu cầu 25/12/2026).
12. Đồng hồ: đếm ngược, đếm xuôi, nhạc nền và chuông tùy chọn (thầy Khái yêu cầu 29/12/2026).

Đang làm hoặc dự kiến:
- Ôn tập và Kiểm tra (bản nâng cấp): phiếu học tập, thẻ tương tác, làm bài, chấm, trả bài. Thí điểm lớp 4 trước.
- Module sinh hoạt chuyên môn: làm sau khi app hoàn chỉnh. (thầy bổ sung vai trò và chức năng khi chốt)

## 5. Luật không được phá

Đây là phần quan trọng nhất. Sửa gì cũng phải giữ đủ các luật này.

1. Không làm mất dữ liệu của giáo viên. Dữ liệu lớp học (học sinh, câu hỏi, điểm) nằm trong trình duyệt của từng máy. Không đổi tên, không xóa khóa lưu trữ cũ trong localStorage hay IndexedDB. Bản mới phải đọc được dữ liệu và file sao lưu của bản cũ.
2. Dữ liệu học sinh không gửi lên mạng, không đưa lên GitHub hay Vercel.
3. Không đưa khóa API (Gemini hay bất kỳ khóa nào) vào repo. Bản web không có AI cho tới khi thầy quyết khác.
4. App chạy được khi mất mạng. Mỗi lần sửa phải nâng số bộ nhớ đệm trong `sw.js` (dạng `hmv-ban-chinh-x.xx`) để máy giáo viên nhận bản mới.
5. Không sửa thẳng vào `main`. Sửa trên nhánh khác, mở bản Preview của Vercel, thầy bấm thử đạt rồi mới gộp.
6. Giữ nguyên các trò chơi đang có và cách chơi của chúng. Sửa trò này không được làm hỏng trò khác.
7. Giữ kiến trúc hiện tại: HTML và JavaScript thuần, chạy không cần cài đặt. Không chuyển sang framework khác, không viết lại cả app.
8. Màn hình trình chiếu không được để lộ những gì chỉ giáo viên được biết (Tuỳ chọn học sinh, đáp án trước khi công bố).
9. Bài làm offline chỉ là bài luyện tập. Không gọi đó là điểm kiểm tra chính thức, vì đáp án vẫn nằm trong máy.
10. Chữ trên màn hình bằng tiếng Việt, câu ngắn, từ quen với học sinh và giáo viên miền Nam.

## 6. Thế nào là "chạy đúng"

Trước khi gộp vào `main`, phải qua hết danh sách này trên bản Preview:

- [ ] Mở trang không có lỗi, không màn hình trắng.
- [ ] Thêm một học sinh, tải lại trang, học sinh vẫn còn.
- [ ] Dữ liệu cũ trên máy (học sinh, Kho câu hỏi) vẫn còn đủ sau khi lên bản mới.
- [ ] Vòng quay quay và dừng đúng; Tuỳ chọn học sinh bật thì chỉ gọi bạn đã tích.
- [ ] Chơi trọn một trận Kéo co và một trận Bóng bay bằng bộ câu hỏi mẫu.
- [ ] Sao lưu ra file JSON rồi khôi phục lại được.
- [ ] Tắt mạng, tải lại trang, app vẫn mở được.
- [ ] Xem được trên điện thoại (khoảng 390px) và máy chiếu, không tràn ngang.
- [ ] Tính năng vừa sửa chạy đúng như thầy mô tả.

Nếu có bộ kiểm thử tự động (thư mục `kiem-thu/`) thì chạy hết. Một bài báo lỗi là chưa được gộp.

## 7. App dựa vào những gì bên ngoài

| Dịch vụ | Dùng để | Tài khoản | Cần để ý |
|---|---|---|---|
| GitHub | Giữ code | khaicdv4-svg | |
| Vercel | Đưa bản web lên mạng | (thầy bổ sung) | Gói miễn phí có giới hạn |
| Gemini (Google) | Trợ lý AI ở bản trên máy | (thầy bổ sung) | Google đổi phiên bản model thì phải sửa tên model |
| Supabase | Đăng nhập, lưu bài làm cho phần Ôn tập và Kiểm tra (bản nâng cấp) | (thầy bổ sung) | Chưa dùng thật; dự án miễn phí bị tạm dừng nếu lâu không dùng |
| Thư viện đọc Word, Excel | Nhập danh sách, nhập câu hỏi | Đã đóng gói sẵn trong app | |

Phông chữ, âm thanh, nhạc nền đã nằm sẵn trong app, không tải từ ngoài.

## 8. Khi nhờ AI làm việc với app

- Đọc file này và `AGENTS.md` trước khi sửa.
- Nói rõ sẽ sửa file nào trước khi sửa. Sửa nhỏ, đúng chỗ.
- Tìm ra nguyên nhân rồi mới sửa. Sửa hai lần chưa được thì dừng lại, báo cho thầy.
- Làm xong báo ngắn: đã sửa gì, ở file nào, kiểm thử ra sao, còn gì chưa làm.
- Không tự gộp vào `main`, không tự đưa lên bản cả trường dùng.
- Ghi thay đổi vào `HOC-MA-VUI-BAN-CHINH/DOC-TRUOC.md`.

## 9. Việc còn treo

- Số phiên bản đang ghi lệch nhau: README ghi 2.8, đầu `DOC-TRUOC.md` ghi 2.15, `sw.js` ở bản nâng cấp ghi 2.82. Nên thống nhất lấy số trong `sw.js` làm chuẩn và sửa hai chỗ kia.
- Thư mục gốc repo còn nhiều file thử nghiệm cũ (`gd1-*.js`, `check-*.js`, các file QUALITY-AUDIT). Nên gom vào một thư mục riêng cho gọn.
- Chưa có lịch sao lưu dữ liệu định kỳ cho giáo viên. Đề xuất: nhắc giáo viên bấm sao lưu mỗi tháng.
