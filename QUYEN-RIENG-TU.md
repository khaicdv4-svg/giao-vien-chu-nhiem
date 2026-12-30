# Quyền riêng tư và dữ liệu học sinh

Trang này ghi rõ Học mà vui lưu dữ liệu ở đâu, gửi gì ra ngoài và ai xem được. Nội dung đối chiếu với code bản 2.71 (05/12/2026), bổ sung Video Toán và Đồng hồ ở bản 2.89 (29/12/2026), đăng nhập Gmail ở bản 2.90 (30/12/2026). Khi app thêm tính năng có gửi dữ liệu đi, phải cập nhật trang này.

## Dữ liệu nằm ở đâu

Danh sách học sinh, điểm thi đua, điểm danh, Kho câu hỏi và cài đặt nằm trong trình duyệt của từng máy (localStorage và IndexedDB). Tệp âm thanh riêng chọn trong Đồng hồ cũng chỉ nằm trên máy đó. App không có máy chủ riêng chứa các dữ liệu này. Dữ liệu không đưa lên GitHub hay Vercel.

Xóa dữ liệu trình duyệt hoặc đổi máy là mất dữ liệu. Giáo viên nên vào Cài đặt và dữ liệu, bấm sao lưu ra file JSON định kỳ. File sao lưu có tên học sinh, cần cất giữ như sổ điểm.

## Những lúc app gửi dữ liệu ra ngoài

| Tính năng | Gửi gì | Gửi tới đâu | Có tên học sinh không |
|---|---|---|---|
| Đếm lượt dùng (2.61) | Mỗi trình duyệt mỗi ngày một dòng: ngày, một mã ngẫu nhiên của trình duyệt, tên app | Supabase | Không |
| Chế độ giấy (quét thẻ bằng điện thoại) | Số thẻ và chữ A, B, C, D từ điện thoại; câu hỏi đang chiếu từ máy tính. Tin nhắn chỉ chuyển tiếp giữa các máy đang mở cùng phòng, không ghi lại | Supabase Realtime | Không |
| Bảng con thông minh | Ảnh chụp lớp chuyển từ điện thoại lên máy tính qua kênh như Chế độ giấy; máy tính gửi ảnh cho Gemini đọc bảng con và chấm. App không lưu ảnh | Supabase Realtime, Google Gemini | Ảnh có thể có khuôn mặt học sinh |
| Đồng bộ bằng mã QR (2.70) | Kho câu hỏi, danh sách học sinh, điểm, danh mục lớp. Dữ liệu được mã hóa AES-GCM ngay trên máy; máy chủ chỉ giữ khối đã mã hóa, không đọc được. Ảnh học sinh không đồng bộ | Supabase | Có, nhưng đã mã hóa |
| Đăng nhập Gmail để đồng bộ (2.90) | Địa chỉ Gmail, tên và ảnh đại diện của tài khoản Google, mã ghép của kho dữ liệu. Dữ liệu lớp học vẫn mã hóa trên máy như dòng trên. Nhưng mã ghép nằm trên máy chủ, nên người quản trị Supabase của app về kĩ thuật có thể mở được kho này. Muốn kín hoàn toàn thì ghép bằng mã 12 chữ số hoặc QR, không đăng nhập Gmail | Supabase, Google | Có, đã mã hóa, trừ lưu ý bên cạnh |
| Trợ lý AI | Nội dung bài học, trang sách giáo khoa, file Word hoặc PDF giáo viên chọn làm nguồn soạn câu hỏi | Google Gemini, bằng khóa riêng của giáo viên | Không, trừ khi giáo viên tự đưa vào |
| Video Toán (2.87) | Đề toán giáo viên gõ hoặc ảnh chụp đề, và lời đọc của video | Google Gemini, bằng khóa riêng của giáo viên | Họ tên có trong danh sách lớp được che trước khi soạn; lời đọc còn tên gọi. Ảnh đề thì app không che được |
| Chọn bài từ PPCT Hub | Gmail của giáo viên để đăng nhập; app tải phân phối chương trình và ảnh trang sách | Supabase của PPCT Hub, Google | Không |

Đồng bộ, Trợ lý AI và PPCT Hub chỉ chạy khi giáo viên tự bật hoặc tự đăng nhập. Mất mạng thì các phần còn lại của app vẫn dùng được.

## Khóa và mật khẩu

- Khóa Gemini do từng giáo viên tự dán, chỉ nằm trong trình duyệt của người đó. Khóa đi thẳng từ trình duyệt tới Google, không qua Vercel hay máy của người khác.
- Trong code có các khóa công khai của Supabase (dạng `sb_publishable_…`). Loại khóa này được phép để lộ; quyền đọc ghi do luật trên máy chủ Supabase quyết định.
- Không đưa khóa bí mật, mật khẩu hay dữ liệu học sinh lên repo. `.gitignore` đã chặn thư mục `CAI-DAT-AI/` và file `.env`.

## Lưu ý khi dùng trên lớp

- Đăng nhập Gmail trên màn hình tương tác thì chọn "Máy dùng chung" và nhớ bấm Đăng xuất. Tài khoản Google trên Chrome phải đăng xuất riêng. Ảnh học sinh, Video Toán, khóa Gemini đã thêm trên máy đó vẫn nằm lại máy.
- Màn hình trình chiếu không hiện những gì chỉ giáo viên được biết (Tuỳ chọn học sinh, đáp án trước khi công bố).
- Khi dùng Bảng con thông minh, nên chụp sao cho thấy rõ bảng con, hạn chế cận mặt học sinh.
- Bài làm offline chỉ là bài luyện tập, không dùng làm điểm kiểm tra chính thức.

## Liên hệ

Thầy Võ Việt Khái, Trường Tiểu học Trần Văn Ơn (TP.HCM). Thắc mắc về dữ liệu, cần xóa dữ liệu đã đồng bộ hoặc báo lỗi: gặp trực tiếp tại trường hoặc mở Issue trên repo.
