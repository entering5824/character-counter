# Audit bảo mật và vận hành

Ngày rà soát: 10/12/2026. Phạm vi: mã và cấu hình hiện có trong thư mục dự án, tập trung vào backend mặc định, frontend, backup và triển khai. Đây là audit mã nguồn và kiểm thử với dữ liệu giả; chưa kiểm tra database, Storage, proxy hay deployment thực tế. Thư mục không có metadata Git và mã đã thay đổi trong quá trình kiểm tra, nên kết quả không gắn với một commit bất biến.

## Phát hiện ưu tiên

1. **Cao — JSON lớn được đọc trước khi giới hạn lưu lượng.** `backend/src/start.mjs:65` cho phép body 50 MB trong chế độ tích hợp; `backend/src/app.mjs:17` phân tích JSON trước middleware giới hạn đăng nhập/đăng ký. Một nguồn chưa xác thực có thể gửi nhiều body lớn đồng thời, gây áp lực bộ nhớ và CPU. Giới hạn theo route và áp dụng kiểm soát lưu lượng trước khi đọc body; kiểm tra thêm giới hạn tại proxy thực tế.

2. **Cao — Restore có thể làm phiên đã thu hồi hợp lệ lại.** `backend/src/modules/management/backup.mjs:56` thay thế bản ghi users bằng dữ liệu trong backup; `backend/src/app.mjs:25` so sánh `sessionVersion` trong token với bản ghi hiện tại. Nếu phiên bản bị lùi, secret không đổi và token cũ chưa hết hạn, token từng bị thu hồi có thể hoạt động lại. Phép thử codec với dữ liệu giả xác nhận điều kiện này. Cần cơ chế thu hồi phiên không bị rollback hoặc đổi secret theo quy trình restore.

3. **Trung bình — Backup có thể thiếu dữ liệu nhưng báo đã xác minh.** `scripts/backup-data.mjs:23` chỉ xuất các collection tìm thấy, không yêu cầu đủ users, characters, scores; dòng 74–95 ghi nhận ảnh tải lỗi trong `unavailable` nhưng vẫn in `backup-verified` và có thể thoát thành công. Xác minh đầy đủ collection và trả trạng thái thất bại hoặc chưa hoàn tất nếu có ảnh tham chiếu không tải được. Bản sao MongoDB và Storage riêng biệt không phải snapshot đồng thời.

4. **Trung bình — Ghi đè roster giữa các phiên.** `frontend/src/features/dashboard/useDashboardState.js:110` gửi danh sách lựa chọn không kèm revision; `backend/src/modules/roster/roster.mjs:53` chỉ kiểm tra revision khi được cung cấp. Phiên cũ có thể ghi đè lựa chọn đã lưu của phiên khác. Phép thử với repository giả xác nhận ghi cũ được chấp nhận. Gửi và bắt buộc kiểm tra revision, xử lý xung đột rõ ràng.

5. **Trung bình — Receipt của bộ đếm tăng không giới hạn.** `backend/src/modules/counters/service.mjs:85` và dòng 128–129 thêm mutation ID và receipt vào document; `backend/src/modules/read/read-model.mjs:76` trả toàn bộ ID khi đọc. Dữ liệu và phản hồi tăng theo thời gian, có thể chạm giới hạn kích thước document MongoDB. Thiết kế thời hạn lưu/compact receipt tương thích với khoảng thời gian retry.

6. **Trung bình — Các API đọc công khai chưa có giới hạn trong ứng dụng.** `backend/src/app.mjs:237` và dòng 240 không dùng bộ giới hạn của các route `/api/public/*`; OBS ẩn danh có thể gọi `/api/state`, dẫn đến đọc điểm và danh mục (`backend/src/modules/read/read-model.mjs:64`). Tải thực tế phụ thuộc cấu hình proxy và cơ sở dữ liệu. Cân nhắc giới hạn phù hợp, cache và đo tải.

7. **Trung bình — Giới hạn theo IP có thể gom người dùng sau proxy.** `backend/src/app.mjs:45` dùng `req.ip` trong khi không thấy cấu hình proxy tin cậy. Nếu backend thấy cùng một địa chỉ proxy, nhiều người có thể cùng chịu hạn mức đăng nhập; nếu nhiều instance, giới hạn trong bộ nhớ cũng không được chia sẻ. Xác minh topology rồi cấu hình proxy tin cậy theo đúng đường mạng và dùng limiter phù hợp.

8. **Trung bình — Health check không phản ánh kết nối database.** `/health` tại `backend/src/app.mjs:41` luôn trả OK; `render.yaml:8` dùng endpoint này. Khi MongoDB bị mất sau khởi động, health check vẫn có thể thành công. Tách liveness khỏi readiness và kiểm tra dependency với timeout theo nhu cầu vận hành.

9. **Thấp — Service worker có thể trả sai trang khi offline.** `frontend/public/sw.js:76` ghi mọi navigation thành `/index.html`. Giả lập đã tái hiện: mở `/admin.html` rồi mất mạng, truy cập `/` nhận HTML trang admin. Lưu cache theo entry point hoặc chỉ dùng HTML chính làm fallback cho các route phù hợp.

10. **Thấp — Cấu hình được tài liệu hóa không có hiệu lực trên backend mặc định.** README mô tả `SESSION_TTL_SECONDS` và `REQUEST_BODY_LIMIT`, nhưng `backend/src/start.mjs:65` không truyền TTL từ môi trường và đặt body limit cố định. Đồng bộ cấu hình runtime và tài liệu.

11. **Thấp — Lint không đạt.** Lần kiểm tra gần nhất, `npm run lint` báo lỗi `react-hooks/set-state-in-effect` tại `frontend/src/features/dashboard/useDashboardState.js:167`; vì lint thuộc `npm test`, cổng kiểm tra tổng thể thất bại.

## Kiểm chứng và giới hạn

- `npm run test:rebuild`: 67/67 đạt với dữ liệu giả và loopback; `npm run test:backend`: 22/22 đạt. Bộ sau bao gồm kiểm thử backend rollback, không chứng minh mọi hành vi backend mặc định.
- `npm run test:architecture`: 3/3 đạt ở lần chạy lại; `npm run build` thành công tại thời điểm chạy. Build đã tạo lại `dist`.
- Một số kiểm thử HTTP ban đầu bị sandbox chặn loopback; khi chạy trong môi trường cho phép loopback, chúng đạt.
- Đăng ký công khai hiện có ở backend mặc định; route ép role `user` và chặn tên tài khoản điều khiển riêng. README hiện cũng mô tả đăng ký công khai. Không xác nhận đây là sai lệch chính sách.
- Công cụ Codex Security không trả mã phiên khi khởi tạo, nên không có báo cáo quét chính thức hoặc review độc lập. Chưa xác minh MongoDB/Storage thật, proxy, sao lưu đang có, khôi phục thực tế hoặc ảnh hưởng production. Các mức ưu tiên là đánh giá từ mã và điều kiện nêu trên, không phải khẳng định đã bị khai thác.
