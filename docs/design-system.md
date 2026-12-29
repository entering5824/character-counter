# Design System — Hệ thống thiết kế

[Mục lục](../README.md)

[Nguồn token](../frontend/src/shared/styles/design-tokens.css) định nghĩa giá trị dùng chung. [UiPrimitives](../frontend/src/shared/components/UiPrimitives.jsx) là nơi kiểm tra thành phần sẵn có trước khi tạo mới.

|Vai trò|Token|Cách dùng|
|---|---|---|
|Nền trang|--cc-color-canvas|#08090d cho khung ứng dụng|
|Bề mặt|--cc-color-surface, --cc-color-surface-raised|#14151a cho nhóm nội dung, #1b1c22 cho lớp nổi|
|Trạng thái|--cc-color-danger, --cc-color-success|Đỏ cho lỗi, xanh cho thành công, luôn kèm chữ hoặc biểu tượng có nhãn|
|Kết quả|--cc-status-win, --cc-status-lose|Phân biệt thắng và thua bằng nhãn và số|
|Chữ|--cc-font-ui-family, --cc-font-display|Inter cho nội dung, Rajdhani cho chữ hiển thị khi có font|
|Bàn phím|--cc-focus-ring, --cc-focus-ring-offset|Giữ vòng focus rõ trên cả nền tối và ảnh game|

## Mẫu áp dụng
~~~css
.counter-panel {
  background: var(--cc-color-surface);
  font-family: var(--cc-font-ui-family);
}
.counter-panel button:focus-visible {
  box-shadow: var(--cc-focus-ring);
}
~~~

Dùng thang --cc-space-*, --cc-radius-* và --cc-control-height-* cho khoảng cách, góc và kích thước điều khiển. Tách màu nhận diện game khỏi màu báo lỗi. Kiểm tra nút ở trạng thái mặc định, hover, focus, đang xử lý và vô hiệu hóa. Với overlay, xem trên cả cảnh sáng và tối. Chạy npm run storybook để duyệt thành phần có story, sau đó chạy [kiểm thử hình ảnh](testing.md).
