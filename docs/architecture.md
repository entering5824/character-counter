# System Architecture — Kiến trúc hệ thống

[Mục lục](../README.md)

~~~mermaid
flowchart LR
  Web[React Dashboard] -->|JSON| API[Express]
  Guest[Hồ sơ công khai] -->|GET| API
  OBS[OBS Browser Source] -->|GET state| API
  API -->|SSE| OBS
  API --> S[Dịch vụ nghiệp vụ]
  S --> R[Repository]
  R --> DB[(MongoDB)]
  DB -->|Change stream| API
  S --> Storage[Supabase Storage]
~~~

## Ranh giới
- [Bootstrap](../backend/src/bootstrap.mjs) chọn chế độ tích hợp. [Start](../backend/src/start.mjs) kết nối MongoDB, kiểm tra collection và index, khởi tạo dịch vụ rồi mở cổng.
- [Express](../backend/src/app.mjs) xử lý phiên, quyền, tuyến HTTP và thư mục dist. Khi phát triển, Vite chuyển tiếp API. Khi triển khai, Express phục vụ cả giao diện và API.
- [Frontend](../frontend/src/features) chia theo tính năng. Các quy tắc dùng hai phía như ID game và nhãn tùy chỉnh nằm trong [shared](../shared).
- Supabase lưu ảnh khi cấu hình. Tệp ảnh nằm ngoài giao dịch ghi điểm của MongoDB.

## Một lượt cập nhật
1. Dashboard gửi delta cùng mã thao tác. API xác định người dùng từ phiên.
2. Dịch vụ đọc revision và kiểm tra biên nhận. Repository ghi theo điều kiện phiên bản trong giao dịch. Khi tranh chấp kéo dài, trả 409.
3. [OBS stream](../backend/src/http/obs-stream.mjs) phát changed đến nguồn liên quan. Nguồn đọc lại state để lấy giá trị chính xác. SSE chỉ mang tín hiệu.
4. Khi stream gián đoạn, client có thể thăm dò lại. Khi kết nối phục hồi, đọc snapshot mới để bù khoảng trống.

Khi chạy nhiều tiến trình, mỗi tiến trình giữ tập kết nối SSE và số liệu đo riêng. Đánh giá số kết nối MongoDB và mức tải đọc trước khi tăng số instance.
