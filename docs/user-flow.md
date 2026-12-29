# User Flow — Luồng người dùng

[Mục lục](../README.md)

~~~mermaid
flowchart TD
  A[Trang chủ] --> B[Thử demo]
  A --> C[Xem hồ sơ công khai]
  B --> D{Đã có tài khoản?}
  D -->|Chưa| E{Đang mở đăng ký?}
  E -->|Có| F[Đăng ký và xác minh nếu được yêu cầu]
  E -->|Không| B
  D -->|Rồi| G[Đăng nhập]
  F --> G
  G --> H[Chọn game trên Dashboard]
  H --> I[Ghi kết quả]
  I --> J{Đã đồng bộ?}
  J -->|Chưa| K[Kiểm tra mạng và phiên]
  K --> J
  J -->|Rồi| L[Xem trước trong OBS Studio]
  L --> M[Dán URL vào Browser Source]
  M --> I
~~~

## Các nhánh cần xử lý
1. Quên mật khẩu. Dùng mã khôi phục đã lưu, đặt mật khẩu mới, đăng nhập lại và lưu mã mới. Nếu không còn mã, liên hệ quản trị viên qua kênh riêng.
2. Đặt lại. Chọn phạm vi, xem lại game và xác nhận. Nếu dữ liệu đã đổi ở tab khác, tải lại, kiểm tra số mới rồi quyết định lại.
3. Quản trị. Kiểm tra quyền, chọn game, xem trước bản nhập, xử lý dòng lỗi rồi áp dụng. Mở Dashboard kiểm tra danh mục.
4. Rời dịch vụ. Đợi đồng bộ, xuất JSON, kiểm tra tệp rồi mới xác nhận xóa. Gỡ nguồn OBS trên máy phát.
