# Vận hành Character Counter

## Trước khi phát hành

- Giữ Render Free. Tránh deploy trong buổi stream. Trước buổi phát 5 phút mở dashboard, tải ảnh và thử thay đổi bộ đếm thử nghiệm. Giữ nguồn OBS đang chạy khi mạng lỗi. Không refresh nguồn vì trạng thái gần nhất nằm trong RAM. Khi SSE hoạt động, overlay đọc lại dữ liệu mỗi 60 giây.
- Chạy CI trên đúng SHA. Ghi lại SHA tốt, cấu hình cũ và mã bản backup đã kiểm tra. Tránh xuất secret vào log.
- Chuẩn bị index trước khi chuyển Render sang `RUNTIME_INDEX_MODE=verify`. Từ checkout sạch với biến môi trường của đúng đích chạy `node scripts/ops/migrate-indexes.mjs GachaCounter_staging` trước, sau đó mới dùng tên DB production trong cửa sổ bảo trì. Lệnh tạo index còn thiếu, kể cả TTL. Kiểm tra dữ liệu hết hạn trước khi chạy. Nếu gặp index xung đột hoặc khóa trùng, dừng và xử lý riêng. Không tự xóa index.
- Render Blueprint giả định một proxy tin cậy sát app. Kiểm tra log ingress và đối chiếu hai mạng độc lập trên staging. Với TRUST_PROXY=1, địa chỉ cuối của X-Forwarded-For phải là IP thật do proxy gắn vào. Nếu chưa xác nhận, giữ TRUST_PROXY=0 và kiểm tra đường đi trước khi mở đăng ký. Không dùng số hop nếu có đường truy cập ngắn hơn. Xem [Render](https://render.com/articles/how-render-handles-ddos-attacks).
- Đối chiếu .env.example và render.yaml với dashboard. SESSION_SECRET phải ổn định qua deploy. Chỉ đặt ASSET_CUTOVER bằng tên bucket sau khi xác minh ảnh. Giữ REGISTRATION_ENABLED=0 đến khi cấu hình Turnstile hoàn tất. SHUTDOWN_TIMEOUT_MS phải ngắn hơn thời gian nền tảng cho phép.
- Sau deploy kiểm tra /health, /ready, /status, /api/characters?game=gi, đăng nhập và OBS. Xác nhận cả nguồn cũ sau reconnect và nguồn mới.

## Giám sát miễn phí

Watchdog báo riêng lỗi cấu hình OPS_SITE hoặc OPS_IMAGE khi URL thiếu hay sai định dạng. Kiểm tra bị bỏ qua vì thiếu URL không được tính là dịch vụ ngừng hoạt động. Xem log từng phép thử trong Actions. Với backup, kiểm tra bước Validate backup configuration ở environment backup, lần chạy hoàn tất gần nhất trên main, tuổi snapshot và artifact đúng lần chạy. Chỉ đóng cảnh báo tự động khi tất cả kiểm tra đều đạt.

Trong GitHub Settings → Actions → Variables đặt OPS_SITE bằng origin HTTPS chính thức không chuyển hướng và OPS_IMAGE bằng URL HTTPS công khai của một ảnh nhỏ trong bucket. Bật Issues và thông báo Actions. Chạy Operations watchdog thủ công. Nội dung issue có thể công khai, chỉ chứa nhóm lỗi. Workflow chạy mỗi giờ và sau backup. Theo dõi quota phút và dung lượng artifact. Trên repo riêng, giảm tần suất nếu cần. Lịch có thể bị chậm. Có thể dùng thêm dịch vụ giám sát độc lập miễn phí cho /ready khi livestream.

- Web hoặc database lỗi hai lượt liên tiếp. Kiểm tra log startup, index, mạng Mongo và dist/index.html. Không restart hàng loạt nếu DB đang lỗi.
- /status trả 503 khi có ít nhất 5 phản hồi API 5xx trong một cửa sổ 60 giây (ghi nhận 65 phút, theo process), hoặc stream hỏng chưa có kết nối thành công tiếp theo. Xem obs_disconnected, obs_recovered và shutdown_timeout. Mở một overlay thử để kiểm tra phục hồi. Trạng thái OBS khi chưa có subscriber không chứng minh stream hoạt động.
- Storage lỗi. Mở ảnh mẫu, kiểm tra bucket, quota và quyền đọc. Không đổi khóa khi chưa xác định nguyên nhân.
- Backup thất bại hoặc quá 27 giờ. Kiểm tra quyền runner, Secrets của environment backup, dung lượng đĩa và quota. Chạy lại trên main và xác minh artifact. Không dựa vào watchdog cùng GitHub khi Actions ngừng chạy.

## Rollback và khôi phục

1. Dừng deploy tự động, ghi nhận thời điểm và tạm ngừng ghi nếu nghi dữ liệu sai. Chụp bản sao hiện trạng riêng. Nếu chỉ có lỗi ứng dụng, chọn lại bản deploy tốt và cấu hình tương thích trên Render. Không quay ngược dữ liệu theo code.
2. Với lỗi dữ liệu, chọn bản tốt trước sự cố. Theo [recovery](recovery.md) để giải mã ngoại tuyến và chạy drill. Hằng tuần lưu thêm bản .age trên ổ độc lập, so khớp SHA-256, giữ theo hạn 14 ngày. Hằng tháng thử khóa thật và ghi lại thời gian phục hồi cùng số bản ghi, số ảnh và mốc dữ liệu mới nhất.
3. Trên MongoDB tạm cách ly chạy `npm run restore:drill -- "$PRIVATE/data" 27017 --keep-local`. Lệnh giữ DB tên ngẫu nhiên sau khi xác minh. Chạy `node scripts/backup/restore-storage-local.mjs "$PRIVATE/storage" "$PRIVATE/recovered"` tới thư mục chưa tồn tại. Dùng Linux với filesystem phân biệt chữ hoa thường. Kiểm tra metadata và MIME trong manifest.
4. Dùng mongodump từ DB vừa giữ, mongorestore vào DB trống riêng với namespace đích mới. Tải cây ảnh lên bucket trống trong dự án phục hồi, giữ đường dẫn, MIME và cache. So sánh SHA-256 với manifest sau khi tải lại. Kiểm tra URL tuyệt đối trỏ về dự án cũ. Cấu hình quyền bucket riêng. Không đưa dữ liệu thật vào staging dùng chung.
5. Đối chiếu thay đổi sau snapshot, đặc biệt yêu cầu xóa tài khoản. Xoay SESSION_SECRET khi khôi phục dữ liệu người dùng. Chạy migration và smoke test trên môi trường cách ly. Chỉ chuyển kết nối sau khi xác nhận lượng dữ liệu mất có thể chấp nhận. Giữ đích cũ ở chế độ không ghi để quay lại nếu cần. Xóa bản rõ tạm sau diễn tập theo quy trình bảo mật.
