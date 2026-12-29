# UI/UX Design — Thiết kế trải nghiệm

[Mục lục](../README.md)

## Bố cục và tương tác mong đợi
|Màn hình|Thứ tự ưu tiên|Trạng thái cần kiểm tra|
|---|---|---|
|Trang chủ|Thử đếm, xem mẫu OBS, đăng nhập|Demo hoạt động khi đăng ký đóng. Ảnh lỗi vẫn có nhãn game|
|Đăng nhập|Tên, mật khẩu, ghi nhớ, khôi phục|Giữ tên khi nhập sai. Phân biệt chờ xác minh với sai thông tin|
|Dashboard|Game hiện tại, tổng kết, danh sách, điều khiển từng mục|Phân biệt số 0 với đang tải. Khi lỗi đồng bộ, cho biết thao tác nào cần kiểm tra|
|OBS Studio|Chọn game và bố cục, xem trước, sao chép URL|Tên dài, không có số dương, nhiều mục cùng hiện, mất mạng|
|Tài khoản|Đổi mật khẩu, xuất, xóa|Tách thao tác xóa khỏi xuất, hiển thị đúng tên trước khi xác nhận|

![Dashboard tham khảo](assets/dashboard.webp)

## Tiêu chí duyệt giao diện
Ở 390 px, kiểm tra nút tăng giảm bằng một tay, bàn phím ảo và cuộn trong hộp thoại. Ở 1366 px, kiểm tra tổng kết khi danh sách dài. Dùng Tab để đi qua điều khiển, kiểm tra focus sau khi đóng hộp thoại và đọc nhãn bằng trình đọc màn hình. Thông báo lỗi cần nêu cách xử lý, ví dụ “Điểm đã thay đổi ở tab khác. Tải lại để kiểm tra trước khi đặt lại.”

Ảnh trên minh họa bố cục. Để duyệt thay đổi theo pixel, dùng [bộ snapshot](../tests/e2e/visual.spec.mjs-snapshots).
