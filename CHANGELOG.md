# Nhật ký thay đổi Học mà vui

Mỗi bản một mục, mới nhất ở trên. Số bản lấy theo `HOC-MA-VUI-BAN-CHINH/app/sw.js`.
Ghi chú kỹ thuật chi tiết từng bản xem `HOC-MA-VUI-BAN-CHINH/DOC-TRUOC.md`.

## 2.90 (30/12/2026)
- Đồng bộ các máy có thêm nút "Đăng nhập bằng Gmail". Đăng nhập cùng một Gmail trên máy nào thì dữ liệu về máy đó, khỏi lấy mã. Mã 12 chữ số và mã QR vẫn dùng như cũ.
- Lần đầu, app hỏi có đưa dữ liệu của máy đang dùng lên Gmail không. Không phải dữ liệu của mình thì chọn không đưa.
- Máy dùng chung, màn hình trên lớp: app cất riêng dữ liệu đang có, chỉ hiện dữ liệu của người đăng nhập. Bấm "Đăng xuất" thì app gửi phần vừa làm lên, dọn khỏi máy và trả lại dữ liệu cũ. Mất mạng thì app chưa cho đăng xuất, để không mất phần vừa làm.
- Quên đăng xuất quá 10 giờ thì lần mở sau app nhắc.
- Ảnh học sinh, Video Toán, khóa Gemini không đi theo Gmail.
- Không đăng nhập được khi mở app trong Zalo hoặc Facebook, vì Google chặn. Hãy mở bằng Chrome hoặc Safari.

## 2.89 (29/12/2026)
- Mục mới "⏰ Đồng hồ" ở menu bên trái, dưới Vòng quay kết nối (điện thoại: mục Thêm). Đồng hồ số to, đếm ngược hoặc đếm xuôi, có ốc sên bò về đích để học sinh thấy còn bao lâu.
- Đặt giờ, phút, giây tùy ý hoặc bấm nhanh từ 30 giây đến 35 phút. Đang chạy vẫn thêm, bớt được 1 phút.
- Trong Cài đặt của đồng hồ: chọn nhạc nền, chuông hết giờ, tệp âm thanh riêng, âm lượng, thời gian reo, khung cảnh (đồng cỏ, biển, ban đêm).
- Sang mục khác thì nhạc nền của đồng hồ tắt nhưng giờ vẫn đếm. Góc dưới bên phải có nút nhỏ hiện giờ, bấm vào để quay về. Hết giờ vẫn reo chuông.
- Nút "Phóng to" để chiếu. Chạy được khi mất mạng.

## 2.88 (25/12/2026)
- Sửa lỗi làm mất bộ câu hỏi khi đồng bộ: điện thoại đang mở sẵn app, quét mã mở thêm một trang, rồi sửa câu hỏi ở trang cũ thì các bộ vừa nhận bị xóa, máy tính mất theo. Nay app chỉ ghi đúng bộ vừa sửa.
- Trước khi ghép máy, app cho xem mỗi máy đang có bao nhiêu bộ câu hỏi, bao nhiêu lớp, rồi hỏi chiều đồng bộ: "Đồng bộ tất cả, không mất gì" (nên dùng), "Từ máy tính sang điện thoại" hoặc "Từ điện thoại sang máy tính". Máy đã ghép thì bấm "⇄ Chọn chiều đồng bộ".
- Máy khác xóa bộ câu hỏi hay lớp thì máy này không xóa theo ngay. App hiện dòng nhắc để thầy cô chọn giữ lại hoặc xóa.
- Mỗi lần đồng bộ sắp thay hoặc xóa dữ liệu, app cất một bản sao trên máy. Bấm "↶ Lấy lại dữ liệu cũ" trong hộp Đồng bộ các máy để lấy lại.
- Hai máy cùng sửa một bộ câu hỏi thì giữ cả hai bản.
- Mọi máy đã ghép cần cập nhật lên bản này. Máy còn dùng bản cũ vẫn xóa theo mà không hỏi.

## 2.87b (25/12/2026)
- Video Toán: bấm "Tạo và phát video" là thấy ngay phản hồi. Nút đổi thành "Đang đọc đề...", báo lỗi hiện ngay dưới nút. Trước đây trên điện thoại dòng báo nằm khuất phía trên.
- Chưa có khóa hoặc khóa sai thì có nút "Mở Kết nối AI" ngay dưới nút Tạo.
- Đang chờ giọng đọc sau khi bấm Phát vẫn bấm Tạo được. Trước đây nút Tạo bị khóa tới một phút mà không báo gì.

## 2.87 (25/12/2026)
- Mục mới "🎬 Video Toán" ở menu bên trái, dưới Trợ lý AI (điện thoại: mục Thêm). Gõ đề toán có lời văn hoặc chụp ảnh đề, AI dựng video ngắn có sơ đồ tóm tắt và lời đọc. Mặc định không hiện đáp án.
- Dùng chung API key và mô hình Gemini của app, không phải dán khóa lần nữa. Có 4 đề mẫu xem được khi chưa có key.
- Theo lớp đang chọn: AI soạn lời vừa sức khối lớp đó, video tạo xong tự lưu riêng cho từng lớp trên máy này. Mở lại không tốn lượt AI, mất mạng vẫn phát được.
- Nút "⛶ Phóng to" để chiếu, nút "🎡 Gọi học sinh" mở vòng quay, nút "Tải MP4 cho PowerPoint" (dùng Chrome hoặc Edge trên máy tính).
- Họ tên học sinh có trong danh sách lớp được che trước khi gửi AI. Ảnh đề thì app không che được, thầy cô tự che tên nếu có.

## 2.86 (25/12/2026)
- Bỏ một model giọng đọc của Gemini mà Google đã ngừng từ 17/11/2026 (gemini-3.1-flash-tts-preview). Model này chỉ là lựa chọn dự phòng cuối cùng.
- Giọng đọc AI Gemini nay dùng Flash Lite (gemini-3.8-flash-lite-tts) làm chính, 3.8 Flash làm dự phòng.

## 2.85 (16/12/2026)
- Mục mới "🔗 Đồng bộ các máy" ở nhóm nút dưới cùng menu bên trái (điện thoại: mục Thêm). Dùng chung kho câu hỏi, học sinh, điểm, các lớp giữa máy tính, màn hình tương tác, điện thoại.
- Máy có dữ liệu bấm "📤 Máy này đã có dữ liệu" là hiện mã 12 chữ số thật to. Máy kia gõ 12 số vào ô "📥 Nhận dữ liệu" là xong, không cần camera, không cần gõ mã dài.
- Ô nhập mã luôn hiện trong hộp Đồng bộ, kể cả máy đã ghép rồi.
- Mã chỉ dùng một lần, trong 30 phút. Mã QR hiện ngay bên dưới để điện thoại quét. Dữ liệu vẫn được mã hóa trước khi gửi đi.

## 2.84 (16/12/2026)
- Thầy cô xóa được các bộ câu hỏi có sẵn (bộ mẫu đi kèm app) để Kho gọn theo nhu cầu. Bộ mẫu đã xóa không tự hiện lại khi tải lại trang hay khi app cập nhật.
- Nút mới "🗑 Dọn Kho" ở đầu Kho câu hỏi: đánh dấu nhiều bộ (có nút "Chọn tất cả bộ mẫu") rồi xóa một lần. Xóa từng bộ vẫn ở menu ⋯, nay ghi rõ "🗑 Xóa bộ mẫu…" hoặc "🗑 Xóa bộ…".
- Luôn hỏi lại trước khi xóa. Xóa xong có thanh "↶ Hoàn tác" để lấy lại ngay nếu lỡ tay.
- Nút "↶ Khôi phục bộ mẫu (số bộ)" thay nút "Nạp bộ câu hỏi mẫu": chọn khôi phục từng bộ hoặc tất cả.
- Trong "Xem" một bộ, mỗi câu có nút "🗑 Xóa câu" để bỏ riêng câu không cần.
- Đồng bộ mã ghép và tệp Xuất / Nhập toàn bộ dữ liệu mang theo danh sách bộ mẫu đã xóa: xóa trên máy tính thì màn hình tương tác cũng ẩn theo.

## 2.83 (16/12/2026)
- Xuất / Nhập toàn bộ dữ liệu bằng một tệp: mọi lớp, danh sách học sinh, điểm và toàn bộ Kho câu hỏi (trừ bộ mẫu).
- Mở ở bốn chỗ: nút "⇅ Xuất / Nhập dữ liệu" trên cùng (máy tính, trước đây nút "Lưu dữ liệu" chỉ hiện thông báo), thẻ đầu trang Cài đặt & dữ liệu, nút "⇅ Xuất / Nhập toàn bộ" ở trang Lớp học, nút "⇅ Toàn bộ dữ liệu" ở Kho câu hỏi.
- Khi nhập, chọn "Gộp vào dữ liệu đang có" (không xóa gì, chỉ thêm lớp, học sinh, bộ câu hỏi chưa có) hoặc "Thay bằng dữ liệu trong tệp". Lớp còn 32 tên mẫu thì được thay bằng danh sách thật.
- Có nút "↩ Hoàn tác lần nhập gần nhất" để đưa máy về như trước khi nhập.
- Điện thoại có nút "📤 Gửi tệp (Zalo, Gmail…)" nếu máy hỗ trợ.
- Tệp "Tải file sao lưu" kiểu cũ và tệp một bộ câu hỏi vẫn nhập được. Hai nút sao lưu một lớp cũ trong Cài đặt được thay bằng thẻ mới.

## 2.82 (15/12/2026)
- Lớp 1, 2, 3: câu trắc nghiệm được nhập 3 phương án A, B, C. Kho xếp vào dạng A–B–C–D, không báo "cần đủ bốn phương án", và các trò chơi (Kéo co, Bình chọn, Bóng bay, Giơ tay, Hộp quà, Đường đua, Ai nhanh hơn, Chế độ giấy, Bảng con) dùng được, hiện 3 ô A, B, C.
- Lớp 4, 5 giữ như cũ: trò chơi A–B–C–D cần đủ 4 phương án.
- Trò "Chinh phục tri thức" vẫn cần 4 phương án vì có quyền trợ giúp 50:50.
- App lấy lớp theo câu hỏi, rồi theo bộ câu hỏi, cuối cùng theo lớp đang chọn ở đầu trang.

## 2.81 (15/12/2026)
- Thêm câu hỏi: dán hoặc gõ câu rồi bấm "Xác nhận lưu thành bộ mới" là lưu được ngay, không bắt buộc bấm "Phân tích và xem trước" trước. App tự phân tích; câu nào thiếu đáp án hay cần sửa thì hiện bảng và chỉ rõ câu cần sửa.
- Thông báo khi chưa lưu được nói rõ lý do: chưa có câu, câu cần sửa, hay câu đã có trong Kho.

## 2.80 (15/12/2026)
- Thanh chức năng bên trái nay vừa đúng chiều cao màn hình (máy tính, bảng tương tác, máy tính phóng to chữ). Nhóm "Quản lý Gmail GV", "🔄 Cập nhật phiên bản mới", "Cài đặt & dữ liệu" luôn nằm ở đáy, không còn bị khuất. Màn hình thấp thì danh sách chức năng phía trên tự cuộn được, nút gọn lại một chút.

## 2.79 (15/12/2026)
- Kho câu hỏi: nút "📥 Nhập từ tệp" và "📤 Xuất ra tệp" đặt sát nhau trên đầu Kho. Bấm Xuất ra tệp, chọn bộ, app tải về tệp .json để gửi đồng nghiệp qua Zalo, Gmail. Người nhận bấm Nhập từ tệp, chọn tệp đó.
- Menu ⋯ của từng bộ cũng có "📤 Xuất ra tệp" và "📥 Nhập từ tệp" cạnh nhau (trước đây ghi "Xuất dữ liệu").
- Sửa lỗi: tệp do app xuất ra trước đây nhập lại bị báo "JSON cần là mảng câu hỏi", hoặc câu hỏi bị hiểu nhầm thành Ghép đôi. Nay nhập lại đủ câu, đúng dạng, đúng đáp án, giữ tên bộ và lớp, môn.
- Sửa lỗi không lưu được câu nhập tay: trước đây câu nào có đề bài giống một câu đã có trong Kho (ví dụ "Những hình nào là khối lập phương?") đều bị coi là trùng và bị bỏ qua, dù phương án khác hẳn, nên app báo "Chọn ít nhất một câu mới để lưu". Nay chỉ coi là trùng khi giống cả đề bài lẫn phương án, đáp án. Nếu câu trùng thật, app nói rõ và chỉ cách bỏ dấu "Bỏ qua câu trùng" để vẫn lưu.

## 2.78 (15/12/2026)
- Trang Lớp học có nút xanh "💾 Lưu danh sách". Dán danh sách (hoặc chọn file) rồi bấm Lưu: app lưu cho lớp đang chọn, báo "Đã lưu … học sinh của Lớp … lúc …". Mở lại app vẫn còn.
- Lưu xong là Vòng quay, Chia nhóm, Điểm danh, Trang chủ và các trò chơi dùng ngay danh sách đó, không cần tải lại trang.
- Máy mới mở app có sẵn 32 tên mẫu. Trước đây dán danh sách lớp thì tên thật bị nối sau 32 tên mẫu, vòng quay gọi lẫn "Học sinh 20"… Nay lớp chỉ có tên mẫu thì danh sách mới thay hết tên mẫu. Lớp đã có danh sách thật thì dán thêm vẫn nối vào cuối, bỏ tên trùng.
- Có dòng nhắc màu cam khi lớp đang là tên mẫu. Chữ gợi ý trong ô dán hết hiện "\n".

## 2.77 (09/12/2026)
- Hộp "⚙ Câu hỏi" của các trò chơi gọn hơn: sang thẻ "📚 Chọn từ Kho" thì ẩn hàng Lớp/Môn/Bài phía trên, chỉ còn bộ lọc của Kho, không bị trùng hai hàng Lớp, Môn.
- Nối với kho PPCT Hub: hộp "⚙ Câu hỏi" có nút "📚 Chọn tiết từ PPCT Hub" (giống Trợ lý AI). Chọn tiết là app tự điền Lớp, Môn, Bài; đã đăng nhập kho thì "AI soạn giúp" đọc thêm trang SGK của tiết đó.
- Ô Môn đổi thành danh sách chọn, khỏi gõ.
- Bảng con thông minh: phần "AI soạn giúp" cũng có nút "📚 Chọn tiết từ PPCT Hub".

## 2.76 (09/12/2026)
- Hỗ trợ giáo viên dạy Tiếng Anh:
  - AI soạn giúp (Trợ lý AI và nút "⚙ Câu hỏi" trong trò chơi): chọn môn Tiếng Anh thì AI viết câu hỏi và phương án bằng tiếng Anh, bám sách Tiếng Anh Global Success đúng lớp và đúng Unit; phần giải thích vẫn bằng tiếng Việt. AI rà soát câu cũng soát chính tả, ngữ pháp tiếng Anh.
  - Đọc to: câu tiếng Anh đọc bằng giọng tiếng Anh của máy (nếu máy có), phần lệnh tiếng Việt trong câu vẫn đọc giọng Việt. Câu môn khác đọc như cũ.
  - Bảng con thông minh: câu tiếng Anh được chấm đúng chính tả từng chữ cái, không bắt lỗi chữ hoa, chữ thường.
  - Kho câu hỏi có thêm 3 bộ mẫu Tiếng Anh lớp 3, 4, 5 (Unit 1–5, mỗi bộ 10 câu A–B–C–D). Máy đã có bộ mẫu chỉ được nạp thêm 3 bộ này; bộ mẫu cũ thầy cô đã xóa không tự hiện lại.

## 2.75 (09/12/2026)
- Mọi trò chơi dùng Kho (Kéo co, Bình chọn, Bóng bay, Bàn tay phép thuật, Giơ tay giành quyền, Hộp quà, Đường đua, Ai nhanh hơn, Chế độ giấy, Bảng con, Quiz Nghiêng Đầu, Chinh phục tri thức): nút "⚙ Câu hỏi" có thêm hai cách tạo câu hỏi nhanh.
  - ✍ Gõ nhanh: gõ câu hỏi, 4 phương án (hoặc Đúng/Sai), chọn đáp án đúng, bấm Enter là thêm câu.
  - 🤖 AI soạn giúp: điền lớp, môn, bài, chọn số câu, bấm Soạn. Cần khóa Gemini như Trợ lý AI.
- Câu vừa tạo hiện ở phần xem trước để sửa hoặc loại. Bấm "▶ Chơi ngay" là chơi luôn; muốn giữ lại thì tích ô "lưu luôn thành bộ mới trong Kho".
- Hộp "📚 Chọn bộ câu hỏi" có thêm nút "⚡ Tạo câu hỏi nhanh" mở thẳng phần này.

## 2.74 (09/12/2026)
- Bảng con thông minh: thêm khung "⚡ Tạo câu hỏi nhanh" ngay trong trò chơi.
  - Gõ nhanh: gõ câu hỏi, gõ đáp án, bấm Enter là thêm câu. Kiểu A, B, C, D thì gõ các phương án và chọn chữ đúng.
  - AI soạn giúp: chọn lớp, môn, gõ tên bài, bấm "Soạn câu hỏi". AI soạn câu có đáp án ngắn để viết lên bảng (cần khóa Gemini như Trợ lý AI).
  - Câu vừa tạo hiện thành danh sách, bỏ câu nào thì bấm ✕. Bấm Bắt đầu là chơi ngay, chơi hết các câu vừa tạo.
  - Nút "💾 Lưu vào Kho": lưu thành một bộ trong Kho câu hỏi để lần sau và các trò khác dùng lại. Không lưu vẫn chơi được.
- Đang chơi có nút "＋ Câu mới": thêm câu nghĩ ra tại lớp, chiếu ngay hoặc để làm câu tiếp theo. Cuối buổi có nút lưu các câu này vào Kho.

## 2.73 (09/12/2026)
- Sửa lỗi mất danh sách học sinh: trước đây thêm danh sách cho nhiều lớp thì lớp sau đè lên lớp trước, mở lại app chỉ còn một lớp hoặc trống. Nay mỗi lớp lưu riêng, đồng bộ sang điện thoại đủ từng lớp.
- Danh sách cũ bị kẹt do lỗi trên được tự chuyển vào lớp đang chọn (có bản sao lưu trên máy).
- Thêm 5 nhóm và 6 nhóm: Chia nhóm, cột Tổ trong danh sách lớp, các trò chơi Ai nhanh hơn, Đường đua, Hộp quà, Lật mảnh ghép, Giơ tay giành quyền. Kéo co giữ 2–4 đội.

## 2.72 (08/12/2026)
- Thẻ Đồng bộ máy tính – điện thoại chuyển ra cuối Trang chủ, nằm cạnh mã QR "Quét để trải nghiệm". Trong Cài đặt còn nút "Mở thẻ Đồng bộ" dẫn tới đó.

## Tài liệu và dọn dẹp (05/12/2026, app không đổi)
- Bản V1.0 cũ chuyển vào `luu-tru/ban-v1/`; gốc repo chỉ còn tài liệu và thư mục chính.
- Thêm lệnh `npm test`, trang quyền riêng tư và giấy phép.

## 2.71 (05/12/2026)
- Danh sách trò chơi dùng chung: trò mới tự hiện ở Trang chủ, Thư viện trò chơi và nút Chơi ngay của Kho câu hỏi.

## 2.70 (05/12/2026)
- Đồng bộ máy tính và điện thoại bằng mã QR: Kho câu hỏi, danh sách học sinh, điểm, danh mục lớp. Dữ liệu được mã hóa trên máy trước khi gửi đi.

## 2.69 (05/12/2026)
- Trên điện thoại: xếp gọn nút và thẻ lọc ở Trò chơi, Kho câu hỏi, Học sinh, Trợ lý AI.

## 2.68 (05/12/2026)
- Kho câu hỏi: thêm câu hỏi mới vào bộ đã có (menu ⋯, hộp Xem, hộp Sửa bộ, nút dưới câu cuối).

## 2.66 và 2.67 (05/12/2026)
- Trò chơi mới Bảng con thông minh: học sinh viết bảng con, điện thoại quét mã QR chụp cả lớp, ảnh tự gửi lên máy chiếu.
- Có kiểu trả lời A, B, C, D chữ in hoa cho lớp 1; thêm âm thanh, hiệu ứng, vinh danh 3 bạn đứng đầu.

## 2.64 và 2.65 (05/12/2026)
- Chế độ giấy: nút Xuất PDF thẻ; Vòng gỡ điểm ở cuối trò chơi.

## 2.63 (02/12/2026)
- Đếm lượt dùng app theo ngày, không ghi tên người dùng.

## 2.60 đến 2.62 (01 và 02/12/2026)
- Chế độ giấy: nhận thẻ nhanh hơn; tên học sinh hiện trên màn hình câu hỏi, ai nộp rồi thì chuyển sang cột bên phải; giao diện gọn khi bung toàn màn hình.

## 2.56 đến 2.59 (27/11/2026)
- Quét thẻ: đọc được thẻ nhỏ ở cuối lớp, chống nhận nhầm đáp án, tự chỉnh theo hướng cầm điện thoại, nhắc khi điện thoại khóa xoay màn hình.
- Chế độ giấy: hiệu ứng và âm thanh chúc mừng khi nhận thẻ, chốt đáp án, kết thúc.
- Giọng đọc AI có tiếng sớm hơn.

## 2.49 đến 2.55 (25 và 27/11/2026)
- Đăng nhập kho PPCT Hub bằng Gmail giáo viên. Tổ trưởng thêm và duyệt Gmail ngay trong app (nút Quản lý Gmail GV).
- 2.52: sửa lỗi "Mất mạng" ở Chế độ giấy, kênh nối điện thoại có máy chủ dự phòng.

## 2.44 đến 2.48 (25/11/2026)
- Chế độ giấy viết lại: in thẻ A, B, C, D, quét cả lớp bằng điện thoại qua mã QR, xuất kết quả.
- Trợ lý AI chọn bài từ PPCT Hub, tự lấy ảnh trang sách giáo khoa làm nguồn soạn câu hỏi.
- Chơi ngay có thêm Chế độ giấy.

## Trước 2.44 (11/10 đến 30/10/2026)
- Từ bản 1.1 đến 2.23 và các sửa đổi tới 30/10/2026: xem `HOC-MA-VUI-BAN-CHINH/DOC-TRUOC.md`. Các mốc chính: 2.8 đưa lên GitHub và Vercel (11/10), 2.9 hai trò chơi camera, 2.10 Trợ lý AI trên bản web với khóa tự dán, 2.11 đến 2.14 cài app lên điện thoại và giao diện điện thoại mới, 2.15 luật trận đấu chung.
