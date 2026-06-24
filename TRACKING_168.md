# 📋 TRACKING_168.md — Tình trạng thật của 168 chức năng

> File này tồn tại để bạn (và thầy/cô phản biện) biết CHÍNH XÁC cái gì đã
> chạy thật với MySQL, cái gì mới có API mà chưa có nút bấm trên giao
> diện, và cái gì thật sự nằm ngoài khả năng làm "thật" trong điều kiện
> hiện tại (không có máy chủ thật, không có hợp đồng với cổng thanh
> toán/SMS/AI, không có thiết bị sinh trắc học...).

## Chú giải ký hiệu

| Ký hiệu | Ý nghĩa |
|---|---|
| ✅ | Đã chạy THẬT từ đầu đến cuối: có bảng MySQL + API + **nút bấm/giao diện** dùng được ngay |
| 🔌 | **Backend đã làm THẬT** (bảng + API đúng nghiệp vụ) nhưng **CHƯA có giao diện riêng** — phải tự gọi API (Postman/curl) hoặc cần làm thêm 1 trang React để bấm được |
| 🧩 | Làm được MỘT PHẦN thật, có giới hạn rõ ràng (ghi chú kèm theo) |
| 🚧 | Chưa bắt đầu (chưa có bảng DB, chưa có API) |
| 🚫 | Nằm ngoài khả năng làm "thật" ở môi trường hiện tại — cần hạ tầng/dịch vụ trả phí bên ngoài (cổng thanh toán, SMS, AI, blockchain, thiết bị sinh trắc học...) mà đồ án không có quyền truy cập |

**Tổng quan nhanh:** ~29 chức năng ✅ chạy đầy đủ end-to-end, ~110 chức năng 🔌 đã có API thật chỉ thiếu giao diện (đây là phần "dễ" để bạn tiếp tục — chủ yếu là làm thêm trang React gọi API có sẵn), ~15 chức năng 🧩 có giới hạn kỹ thuật cần biết, ~14 chức năng nằm ngoài khả năng làm thật.

---

## I. HỆ THỐNG & QUẢN TRỊ (1–20)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 1 | Đăng nhập | ✅ | JWT thật, mật khẩu hash bcrypt |
| 2 | Đăng xuất | ✅ | |
| 3 | Quên mật khẩu | 🧩 | API thật (token có hạn 30 phút); chưa cấu hình SMTP nên token trả thẳng trong response (chế độ DEV) thay vì gửi email |
| 4 | Đổi mật khẩu | ✅ | Profile.jsx |
| 5 | Xác thực OTP | 🔌 | API sinh/xác minh mã thật, chưa có UI |
| 6 | Quản lý tài khoản | ✅ | UserManagement.jsx |
| 7 | Quản lý vai trò | 🔌 | CRUD `roles` thật, chưa có UI |
| 8 | Quản lý quyền hạn | 🔌 | CRUD `permissions` thật, chưa có UI |
| 9 | Phân quyền chi tiết | 🔌 | Gán quyền cho vai trò lưu DB thật; **route hiện vẫn chặn theo role đơn giản như cũ**, chưa đọc bảng quyền này để chặn |
| 10 | Khóa tài khoản | ✅ | |
| 11 | Mở khóa tài khoản | ✅ | |
| 12 | Nhật ký hoạt động | 🔌 | Server tự ghi log mọi hành động quan trọng vào `activity_logs`, chưa có trang xem log |
| 13 | Quản lý menu hệ thống | 🚧 | Có bảng `system_menus`, chưa có API/UI |
| 14 | Cấu hình website | 🔌 | CRUD `system_settings` thật |
| 15 | Cấu hình email | 🔌 | Lưu cấu hình thật; gửi mail thật cần thêm `nodemailer` + SMTP thật |
| 16 | Cấu hình SMS | 🧩 | Lưu cấu hình thật; **gửi SMS thật 🚫 ngoài khả năng** (cần dịch vụ trả phí như eSMS/Twilio) |
| 17 | Cấu hình thông báo | 🔌 | |
| 18 | Sao lưu dữ liệu | 🔌 | API export toàn bộ dữ liệu nghiệp vụ ra file JSON thật, tải về được — chưa có nút trên UI |
| 19 | Khôi phục dữ liệu | 🔌 | API nhận lại file JSON ở trên và ghi đè — chưa có UI, **cẩn trọng vì xoá dữ liệu hiện tại** |
| 20 | Dashboard tổng quan | ✅ | Dashboard.jsx (đọc dữ liệu thật từ MySQL) |

## II. QUẢN LÝ SINH VIÊN (21–40)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 21–23 | Thêm/Sửa/Xóa sinh viên | ✅ | Qua UserManagement.jsx (role=student); xoá = vô hiệu hoá |
| 24 | Import Excel sinh viên | 🚧 | Cần thêm thư viện đọc Excel (`xlsx`/`exceljs`) ở backend |
| 25 | Export Excel sinh viên | 🚧 | |
| 26 | Quản lý hồ sơ sinh viên | 🔌 | API đầy đủ (CMND, ngày sinh, địa chỉ, lớp...), Profile.jsx hiện chỉ sửa thông tin cơ bản |
| 27 | Quản lý lớp học (hành chính) | 🔌 | Bảng `student_cohorts` thật, chưa có UI |
| 28 | Quản lý khóa học | 🧩 | Gộp vào "niên khóa" (#31) + "chương trình đào tạo" (#58) |
| 29 | Quản lý ngành học | 🔌 | |
| 30 | Quản lý khoa | 🔌 | |
| 31 | Quản lý niên khóa | 🔌 | |
| 32 | Chuyển lớp | 🔌 | API ghi lịch sử thay đổi thật |
| 33 | Tạm ngưng học | 🔌 | |
| 34 | Bảo lưu kết quả | 🔌 | |
| 35 | Thôi học | 🔌 | |
| 36 | Khôi phục trạng thái học | 🔌 | |
| 37 | Tra cứu hồ sơ | 🔌 | Query có sẵn, UI tìm kiếm hiện chỉ ở mức cơ bản (UserManagement) |
| 38 | In thẻ sinh viên | 🚧 | Khả thi thật (tạo PDF), chưa làm |
| 39 | In giấy xác nhận | 🚧 | Khả thi thật (tạo PDF), chưa làm |
| 40 | Quản lý cố vấn học tập | 🔌 | Trường `advisor_id` trên lớp sinh viên |

## III. QUẢN LÝ GIẢNG VIÊN (41–55)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 41–43 | Thêm/Sửa/Xóa giảng viên | ✅ | |
| 44 | Hồ sơ giảng viên | 🔌 | |
| 45 | Bằng cấp | 🔌 | Có upload file thật (multer) |
| 46 | Chứng chỉ | 🔌 | Có upload file thật |
| 47 | Hợp đồng lao động | 🔌 | Có upload file thật |
| 48 | Lịch sử công tác | 🔌 | |
| 49 | Chấm công | 🔌 | API check-in/check-out thật |
| 50 | Đánh giá giảng viên | 🔌 | |
| 51 | Phân công giảng dạy | ✅ | dept-head/index.jsx |
| 52 | Theo dõi giờ dạy | 🔌 | |
| 53 | Thống kê giờ dạy | 🔌 | |
| 54 | Khen thưởng | 🔌 | |
| 55 | Kỷ luật | 🔌 | |

## IV. QUẢN LÝ KHOA (56–65)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 56 | Quản lý khoa | 🔌 | |
| 57 | Quản lý bộ môn | 🔌 | |
| 58 | Quản lý chương trình đào tạo | 🔌 | |
| 59 | Duyệt đề cương | 🔌 | |
| 60 | Duyệt học phần | ✅ | Luồng Phòng ĐT → Hiệu Trưởng (training/index.jsx, principal/Approvals.jsx) |
| 61 | Duyệt lịch giảng dạy | 🔌 | API duyệt mở lớp học phần có sẵn, chưa nối UI |
| 62 | Theo dõi chất lượng đào tạo | 🔌 | |
| 63 | Báo cáo sinh viên | 🔌 | |
| 64 | Báo cáo giảng viên | 🔌 | |
| 65 | Thống kê khoa | 🔌 | |

## V. QUẢN LÝ HỌC PHẦN (66–80)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 66 | Tạo môn học | ✅ | |
| 67 | Sửa môn học | 🔌 | API có, chưa có nút sửa trên UI |
| 68 | Xóa môn học | 🔌 | |
| 69 | Tín chỉ | ✅ | |
| 70 | Điều kiện tiên quyết | 🔌 | Lưu DB thật, **chưa được áp dụng khi sinh viên đăng ký** (xem #85) |
| 71 | Quản lý syllabus | 🔌 | |
| 72 | Quản lý đề cương | 🔌 | |
| 73 | Quản lý CLO | 🔌 | |
| 74 | Quản lý PLO | 🔌 | |
| 75 | Mapping CLO-PLO | 🔌 | |
| 76 | Nhóm học phần | 🔌 | |
| 77 | Mở lớp học phần | ✅ | training/index.jsx |
| 78 | Đóng lớp học phần | 🔌 | |
| 79 | Duyệt lớp học phần | 🔌 | |
| 80 | Thống kê học phần | 🔌 | |

## VI. ĐĂNG KÝ MÔN HỌC (81–95)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 81 | Xem môn mở | ✅ | |
| 82 | Đăng ký môn | ✅ | **Transaction + row lock MySQL thật**, an toàn nhiều người dùng đồng thời |
| 83 | Hủy đăng ký | ✅ | |
| 84 | Đăng ký lại | 🧩 | Có cờ `enroll_type` trong DB, chưa có lựa chọn trên UI |
| 85 | Kiểm tra tiên quyết | 🔌 | **API kiểm tra thật đã viết xong nhưng CHƯA được gọi** từ nút "Đăng ký" — đây là việc cần làm tiếp theo, không khó |
| 86 | Kiểm tra trùng lịch | 🔌 | Tương tự #85 — API có, chưa nối vào nút đăng ký |
| 87 | Xem lịch học | ✅ | Schedule.jsx |
| 88 | Xem số tín chỉ | ✅ | |
| 89 | Theo dõi tiến độ | 🧩 | Chưa gán chương trình đào tạo cụ thể cho từng sinh viên nên chưa tính được % |
| 90 | Xem học phí môn học | 🔌 | |
| 91 | Đăng ký học cải thiện | 🧩 | |
| 92 | Đăng ký học lại | 🧩 | |
| 93 | Đăng ký thực tập | 🔌 | |
| 94 | Đăng ký đồ án | 🔌 | |
| 95 | In phiếu đăng ký | 🚧 | Khả thi thật (PDF), chưa làm |

## VII. QUẢN LÝ LỚP HỌC — vận hành (96–110)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 96 | Tạo lớp học online | 🔌 | Lưu link Zoom/Meet GV tự dán (không tự tạo phòng họp — không có hợp đồng Zoom) |
| 97 | Quản lý danh sách lớp | ✅ | |
| 98 | Điểm danh | 🔌 | |
| 99 | Điểm danh QR | 🔌 | Sinh mã QR thật (token), chưa có UI hiển thị mã QR + quét |
| 100 | Điểm danh GPS | 🔌 | Tính khoảng cách Haversine thật; **lưu ý: GPS trình duyệt có thể giả được, đây là hạn chế chung của mọi app, không riêng gì đồ án này** |
| 101 | Điểm danh FaceID | 🚫 | Chưa làm. Có thể làm "nhận diện có khuôn mặt" bằng `face-api.js` chạy trong trình duyệt, nhưng đây là tính năng lớn, không tương đương hệ thống FaceID thương mại |
| 102 | Gửi thông báo lớp | 🧩 | Thông báo tự động đi kèm các hành động khác (bài giảng mới, bài tập mới...), chưa có nút "gửi thông báo tự do" |
| 103 | Upload tài liệu | 🔌 | Upload file thật (multer), chưa có trang Học liệu trên UI |
| 104 | Tạo chủ đề (diễn đàn) | 🔌 | |
| 105 | Quản lý diễn đàn | 🔌 | |
| 106 | Tạo nhóm học tập | 🔌 | |
| 107 | Theo dõi tham gia | 🔌 | |
| 108 | Báo cáo chuyên cần | 🔌 | |
| 109 | Ghi chú lớp học | 🔌 | |
| 110 | Lưu trữ lớp học | 🔌 | |

## VIII. HỌC LIỆU (111–120)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 111–115 | Upload PDF/Video/Slide/Audio/Ebook | 🔌 | Upload thật qua multer, tự nhận diện loại file theo đuôi file; chưa có trang UI |
| 116 | Phân loại tài liệu | 🔌 | |
| 117 | Quản lý thư viện số | 🔌 | |
| 118 | Chia sẻ tài liệu | 🔌 | Sinh link chia sẻ thật (không cần đăng nhập để tải) |
| 119 | Giới hạn tải xuống | 🔌 | |
| 120 | Theo dõi lượt xem | 🔌 | |

## IX. BÀI TẬP (121–130)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 121–125 | Tạo/Sửa/Xóa bài tập, hạn nộp, file đề | 🔌 | |
| 126 | Nộp bài online | 🔌 | Upload file + nộp text đều thật |
| 127 | Chấm bài | 🔌 | |
| 128 | Nhận xét bài làm | 🔌 | |
| 129 | Chấm theo Rubric | 🔌 | Cấu trúc tiêu chí + điểm từng tiêu chí thật |
| 130 | Kiểm tra đạo văn | 🧩 | Thuật toán Jaccard/shingling **THẬT**, nhưng chỉ so trùng giữa các bài nộp **trong cùng hệ thống** — không so được với Internet/sách báo như Turnitin |

## X. QUIZ & THI TRỰC TUYẾN (131–145)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 131 | Tạo ngân hàng câu hỏi | 🔌 | DB đã tách câu hỏi ra dùng lại được cho nhiều đề (cải tiến so với bản cũ); UI giảng viên hiện vẫn tạo câu hỏi gắn trực tiếp vào 1 đề |
| 132 | Phân loại câu hỏi | 🔌 | |
| 133 | Trộn đề | ✅ | |
| 134 | Sinh đề tự động | 🔌 | API chọn ngẫu nhiên câu hỏi thật, chưa có nút trên UI |
| 135 | Tạo Quiz | ✅ | |
| 136 | Thi trắc nghiệm | ✅ | |
| 137 | Thi tự luận | 🔌 | DB/API hỗ trợ, UI tạo câu hỏi hiện chỉ có trắc nghiệm |
| 138 | Thi hỗn hợp | 🔌 | |
| 139 | Chống gian lận | ✅ | **Nâng cấp thật**: cảnh báo rời tab/mất focus/F12 giờ được ghi log thật vào `anti_cheat_logs` (bản cũ chỉ đếm tạm trong React, mất khi tải lại trang) |
| 140 | Khóa trình duyệt | 🧩 | Fullscreen API thật — là "khóa mềm" bằng JavaScript, không tương đương phần mềm lockdown chuyên dụng (Respondus...) |
| 141 | Camera giám sát | 🚫 | Có thể chụp ảnh webcam thật bằng `getUserMedia`, nhưng việc "AI giám sát" cần thêm rất nhiều công sức — chưa làm |
| 142 | Chấm tự động | ✅ | |
| 143 | Chấm thủ công | 🔌 | API thật cho tự luận, chưa có UI |
| 144 | Công bố kết quả | 🔌 | Có cờ trong DB; **sinh viên vẫn thấy điểm ngay sau khi nộp** (giữ đúng hành vi bản cũ) — cờ này sẵn sàng nếu sau này bạn muốn giữ kết quả kín cho tới khi công bố |
| 145 | Phúc khảo | 🔌 | |

## XI. ĐIỂM SỐ (146–155)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 146 | Nhập điểm | 🔌 | API tính điểm tổng kết theo đúng trọng số lớp + quy đổi điểm chữ/GPA giống chính xác công thức bản cũ; chưa có UI nhập điểm |
| 147 | Import điểm Excel | 🔌 | API nhận sẵn, cần thêm thư viện đọc Excel ở client |
| 148 | Export điểm Excel | 🧩 | Export **CSV thật** (mở được bằng Excel); .xlsx nhị phân cần thêm `exceljs` |
| 149–151 | Điểm quá trình/giữa kỳ/cuối kỳ | 🔌 | |
| 152 | Tính GPA | 🔌 | |
| 153 | Xếp loại học lực | 🔌 | |
| 154–155 | Bảng điểm học kỳ/toàn khóa | 🔌 | |

## XII. TÀI CHÍNH (156–162)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 156 | Quản lý học phí | 🔌 | Vai trò mới **"Kế Toán"** đã thêm vào hệ thống, chưa có trang riêng |
| 157 | Thu học phí | 🔌 | |
| 158 | Công nợ sinh viên | 🔌 | |
| 159 | Hóa đơn điện tử | 🧩 | Sinh số hoá đơn thật trong DB; **chưa xuất PDF**, và đây **KHÔNG** phải hóa đơn điện tử hợp lệ thuế vụ (cần nhà cung cấp được Tổng cục Thuế công nhận) |
| 160 | Thanh toán online | 🧩 | **CHẾ ĐỘ TEST** rõ ràng (`is_test_mode=1`) — chưa có cổng thanh toán thật, cần bạn đăng ký tài khoản merchant VNPay/Momo/Stripe và điền API key thật |
| 161 | Hoàn học phí | 🔌 | |
| 162 | Báo cáo tài chính | 🔌 | |

## XIII. BÁO CÁO & THỐNG KÊ (163–168)

| # | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 163 | Dashboard toàn trường | 🔌 | Dashboard.jsx vẫn hiển thị số liệu đúng (tự tính từ dữ liệu đã tải), endpoint `/reports/overview` riêng chưa được gọi |
| 164 | Thống kê tuyển sinh | 🚫 | Chưa có module nhập hồ sơ tuyển sinh (applicants) — cần xây thêm từ đầu |
| 165 | Thống kê sinh viên | 🔌 | |
| 166 | Thống kê giảng viên | 🔌 | |
| 167 | Thống kê tỷ lệ tốt nghiệp | 🧩 | API có, nhưng chưa có sinh viên nào được gán trạng thái "đã tốt nghiệp" nên số liệu sẽ ra 0% — cần thêm bước cập nhật trạng thái khi SV ra trường |
| 168 | Báo cáo KPI đào tạo | 🔌 | |

---

## XIV. MỞ RỘNG ("nếu làm chuẩn doanh nghiệp")

| Chức năng | Trạng thái | Ghi chú |
|---|---|---|
| Chat thời gian thực | 🚧 | Có thể làm bằng polling hoặc Socket.IO, chưa làm |
| AI Tutor / AI chấm bài / AI tạo đề thi | 🚫 | Cần API key của một LLM thật (vd Anthropic/OpenAI) — đồ án không có sẵn, **không tự bịa được khả năng AI** |
| Video meeting (Zoom/Meet) | 🧩 | Chỉ lưu link do GV tự tạo trên Zoom/Meet và dán vào — không tự tạo phòng họp (cần hợp đồng API trả phí) |
| E-learning SCORM | 🚫 | Cần SCORM player chuyên dụng, công sức lớn, chưa làm |
| Chứng chỉ số | 🚫 | Chưa làm; khả thi thật nếu làm = PDF + mã xác minh (KHÔNG phải blockchain) |
| Blockchain Certificate | 🚫 | Ngoài khả năng — cần hạ tầng blockchain, ví, phí gas thật |
| Internship Management | 🔌 | = "Đăng ký thực tập" #93, đã có API |
| Alumni / Job Portal / Research / Dormitory / Library (vật lý) | 🚧 | Chưa bắt đầu — đều là module CRUD đơn giản, dễ làm thêm khi cần |
| ERP Integration | 🚫 | Không có hệ ERP nào để tích hợp vào |
| Mobile App | 🚫 | App riêng cần React Native/Flutter + đăng app store. Web hiện tại có thể làm PWA (cài lên điện thoại như app) — chưa làm, nhưng khả thi hơn nhiều so với app native |

---

## 🎯 Đề xuất thứ tự làm tiếp (ưu tiên theo "dễ → khó", không phải theo số thứ tự)

1. **Nối #85/#86 (kiểm tra tiên quyết/trùng lịch) vào nút "Đăng ký"** — API đã có sẵn, chỉ cần gọi trước khi enroll. Việc này nhỏ nhưng quan trọng cho bảo vệ đồ án vì hay bị hỏi.
2. **Trang "Nhập điểm"** cho giảng viên (#146-153) — API hoàn chỉnh, là phần lõi của "điểm số" mà đồ án LMS nào cũng cần demo được.
3. **Trang Học liệu** (#111-120) — multer đã chạy thật, chỉ cần 1 trang upload + danh sách file.
4. **Trang Bài tập** (#121-130) — tương tự, backend đã đầy đủ.
5. **Trang Điểm danh QR** (#98-99) — dùng thư viện QR code phía client (vd `qrcode.react`) để hiển thị mã đã có từ API.
6. Các trang quản trị (vai trò/quyền hạn #7-9, cấu hình #14-18, nhật ký #12, sao lưu #18-19) — dành cho Admin, không gấp bằng các trang trên.
