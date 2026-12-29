# Test Plan & Test Cases — Kế hoạch và ca kiểm thử

[Mục lục](../README.md)

## Chuẩn bị
Dùng MongoDB replica set cách ly, hai tài khoản A và B, một quản trị viên, hai tab, một cửa sổ riêng tư và một cảnh OBS thử. Tạo điểm GI và ZZZ khác nhau. Chụp trạng thái đầu mỗi ca. Dùng tài khoản dùng một lần cho thử nghiệm xóa.

|Mã|Thao tác|Kết quả mong đợi|
|---|---|---|
|T01|Đăng nhập A, gọi session, đăng xuất và gọi lại|Đầu tiên trả A, sau đó 401|
|T02|A tăng win GI từ 2, chuyển ZZZ rồi tải lại GI|GI bằng 3, ZZZ và B giữ nguyên|
|T03|Gửi hai lần cùng mutation ID trong một scope|Điểm chỉ tăng một lần, một biên nhận|
|T04|Tab 1 đọc revision, tab 2 tăng điểm, tab 1 reset với revision cũ và ID mới|409, giữ điểm của tab 2|
|T05|Mở hai nguồn cùng game của A và B, ngắt rồi nối mạng, tăng điểm A|Nguồn A bắt kịp Dashboard, B giữ nguyên|
|T06|Khách xem hồ sơ, đọc state OBS rồi gọi mutate không có phiên|Đọc được số, API không trả bí mật, ghi nhận 401|
|T07|Tạo LIVE, tăng lên 2, đổi tên, thêm đủ 5 rồi thử mục thứ 6|Giữ số 2, từ chối vượt giới hạn|
|T08|Tài khoản thiếu settings gửi selected hợp lệ với revision hiện tại|403 và roster không đổi|
|T09|Xuất JSON, kiểm tra chủ và điểm, xóa tài khoản thử đúng mật khẩu|Tệp chỉ chứa dữ liệu thuộc tài khoản, phiên cũ bị từ chối|
|T10|Tạo mã, khôi phục, thử lại cùng mã|Mật khẩu mới dùng được, mã cũ bị từ chối|
|T11|Trong fixture giao dịch, mô phỏng lỗi ghi sự kiện trước commit|Điểm, sự kiện và biên nhận đều giữ trạng thái ban đầu|
|T12|Mô phỏng readiness lỗi rồi khôi phục|health còn trả 200, ready chuyển 503 rồi 200|
|T13|Mở trang ở 390 và 1366 px, dùng Tab, thử nhãn dài|Focus thấy rõ, không mất nút chính hoặc che số|

## Thực thi và quyết định
~~~sh
npm test
npx playwright install chromium
npm run test:smoke
npm run test:regression
~~~
npm test gồm kiến trúc, unit, integration, contract, lint, typecheck và build. Chạy regression trên Windows cho bộ ảnh Chromium hiện tại. So sánh expected, actual và diff trong test-results trước khi cập nhật baseline. Các script test:visual và test:fidelity dùng fixture riêng QA_ROSTER, QA_STORAGE, QA_WEAPONS và QA_ART. Kiểm tra OBS thật riêng với kiểm thử trình duyệt.

Ghi commit, môi trường, mã ca, kết quả thực tế, ảnh đã che dữ liệu và lỗi liên quan. Đề xuất chặn phát hành nếu còn sai điểm, lộ dữ liệu, mất quyền truy cập hợp lệ hoặc không thể khôi phục. Đánh dấu chưa chạy khi thiếu fixture. Bảng trên là kế hoạch nghiệm thu.
