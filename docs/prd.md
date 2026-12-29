# PRD — Yêu cầu sản phẩm

[Mục lục](../README.md)

## Trải nghiệm chính
Một streamer mở Dashboard trước giờ phát, chọn game, thêm bộ đếm và gắn URL vào OBS. Trong buổi phát họ tăng điểm, sửa nhầm và xem kết quả trên cảnh đang dùng. Sau buổi phát họ có thể xuất dữ liệu trước khi đặt lại.

|Ưu tiên đề xuất|Phạm vi|Điều kiện phát hành|
|---|---|---|
|P0 · B1|Đăng nhập, chọn game, tăng giảm, đồng bộ, reset|Tải lại giữ đúng điểm, gửi lại cùng thao tác không cộng đôi trong thời hạn biên nhận|
|P0 · B2|OBS Studio, xem trước, URL chỉ đọc|Kiểm tra cả bốn game và thử ngắt kết nối|
|P1 · B3|Demo, Showcase, hồ sơ, tùy chọn ngôn ngữ|Khách xem được nội dung công khai mà không nhận dữ liệu phiên|
|P1 · B4|Phân quyền, quản lý danh mục và tài khoản|Kiểm thử từ chối quyền lẫn đường đi thành công|

## Phạm vi dữ liệu
Hỗ trợ Genshin Impact, Honkai: Star Rail, Zenless Zone Zero và Wuthering Waves. Nhân vật và trang bị theo game. Bộ đếm tùy chỉnh phục vụ mục tiêu riêng của kênh. Ngoài phạm vi là đọc tài khoản game, tự xác thực lượt quay và dự báo kết quả.

## Theo dõi sản phẩm
Khi bật đo lường, so sánh số sự kiện demo với landing và registered với register_view trong cùng tiến trình, cùng khoảng thời gian. Đây là tỷ lệ sự kiện. Người dùng có thể vào thẳng trang đăng ký hoặc từ chối đo. Đánh giá OBS bằng buổi thử riêng theo [kế hoạch QA](testing.md).
