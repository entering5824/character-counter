# SRS — Đặc tả yêu cầu phần mềm

[Mục lục](../README.md)

## Hợp đồng chức năng
|Mã|Đầu vào và tiền điều kiện|Xử lý và kết quả quan sát được|Ca kiểm thử|
|---|---|---|---|
|F1|Thông tin đăng nhập hợp lệ, tài khoản hoạt động|Cấp phiên, trả người dùng, từ chối phiên hết hạn|T01|
|F2|Phiên hợp lệ, game, khóa đếm, delta và mã thao tác|Ghi điểm theo chủ phiên, trả revision, nhận diện thao tác đã xử lý|T02, T03|
|F3|Phạm vi reset và revision đang xem|So sánh phiên bản trước khi ghi, báo xung đột nếu cũ|T04|
|F4|Chủ kênh và game hợp lệ|Cấp trạng thái công khai và thông báo thay đổi qua SSE|T05, T06|
|F5|Tên bộ đếm riêng|Kiểm tra giới hạn, giữ giá trị khi đổi tên|T07|
|F6|Danh sách roster và phiên bản pool|Xác minh quyền settings và phiên bản độc lập với điểm|T08|
|F7|Phiên của chủ dữ liệu|Xuất JSON, cho phép yêu cầu xóa tài khoản|T09|
|F8|Yêu cầu khôi phục cùng mã và mật khẩu mới|Kiểm tra mã, vô hiệu mã đã dùng|T10|

## Yêu cầu phi chức năng
- Toàn vẹn dữ liệu. Với thao tác có lịch sử và biên nhận, giao dịch lỗi phải hủy cả ba phần. Kiểm tra bằng T11.
- Khả dụng. Phân biệt tiến trình còn sống và máy chủ sẵn sàng phục vụ bằng hai probe ở T12.
- Giao diện. Kiểm tra ở 390 và 1366 px, thao tác bàn phím, nhãn dài và trạng thái mất kết nối theo T13.
- Riêng tư. Phản hồi API dùng no-store. Luồng công khai không trả thông tin xác thực. Kiểm tra T06.

[Quy tắc](business-rules.md) quy định dữ liệu hợp lệ. [API](api.md) mô tả giao thức và [QA](testing.md) mô tả cách xác minh.
