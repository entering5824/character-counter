# Operation & Maintenance — Vận hành và bảo trì

[Mục lục](../README.md)

## Theo dõi
[Operations watchdog](../.github/workflows/operations.yml) chạy vào phút 37 mỗi giờ theo lịch UTC hoặc kích hoạt thủ công. Đặt GitHub Actions Variables OPS_SITE là origin HTTPS và OPS_IMAGE là URL HTTPS của ảnh công khai nhỏ. Bật Issues và kiểm tra một lần chạy thủ công. Khi thiếu biến, xử lý cấu hình trước khi kết luận dịch vụ gián đoạn.

|Triệu chứng|Kiểm tra|Điều kiện kết thúc|
|---|---|---|
|health không phản hồi|Xem log khởi động, PORT, tiến trình và lần deploy cuối|health trả 200|
|health tốt nhưng ready lỗi|Kiểm tra kết nối, DNS MongoDB, quyền đọc characters và dist/index.html|ready trả 200 và lấy được danh mục|
|Khởi động báo thiếu index|So sánh index với [ERD](database.md), kiểm tra đúng DB trước khi chạy ensure|Khởi động lại được ở verify|
|OBS đứng số|So game, owner, counterId với Dashboard. Kiểm tra obs_disconnected, obs_recovered và kết nối SSE|Nguồn cũ và nguồn mới cùng bắt kịp điểm|
|Ảnh hỏng|Kiểm tra URL công khai, bucket và ASSET_CUTOVER|Tải được ảnh mẫu và ảnh của game lỗi|

## Đo lường tùy chọn
PUBLIC_MEASUREMENTS=1 có hiệu lực sau khởi động lại. POST /api/measurements hợp lệ trả 204. [Danh sách nhãn](../shared/measurements.js) giới hạn dữ liệu. Trình duyệt bỏ qua khi bật DNT hoặc GPC. Quyền analytics đọc GET /api/admin/analytics/measurements. Khi tắt trả 404. Mỗi tiến trình đếm riêng từ since và mất số liệu sau restart. Không cộng dồn các snapshot cùng kỳ.

## Sao lưu và diễn tập
GitHub Actions không tạo backup định kỳ. Trước migration, người phụ trách cần xác minh bản sao MongoDB và kho ảnh cùng thời điểm, lưu khóa tách biệt và ghi thời điểm thử phục hồi gần nhất. Kiểm tra đích và tham số trong [scripts/backup](../scripts/backup) trước khi dùng backup:data và backup:storage.

Với archive age tương thích đã có, dùng Linux cách ly, thư mục PRIVATE rỗng chứa bản sao backup.tar.age, đường dẫn IDENTITY trỏ tới khóa riêng và MongoDB tạm trên loopback cổng 27017. Chạy từ checkout đã npm ci. Chỉ giải nén archive tin cậy sau khi kiểm tra danh sách đường dẫn.

~~~sh
umask 077
age -d -i "$IDENTITY" -o "$PRIVATE/backup.tar" "$PRIVATE/backup.tar.age"
tar -tf "$PRIVATE/backup.tar"
~~~
~~~sh
tar -xf "$PRIVATE/backup.tar" -C "$PRIVATE"
npm run verify:storage-backup -- "$PRIVATE/storage"
npm run restore:drill -- "$PRIVATE/data" 27017
node scripts/backup/restore-storage-local.mjs "$PRIVATE/storage" "$PRIVATE/recovered"
~~~

Thư mục recovered phải chưa tồn tại. So sánh báo cáo số bản ghi, metadata, MIME và ảnh mẫu. Ghi thời lượng khôi phục và khoảng dữ liệu thiếu. Khi có sự cố thật, giữ nguyên bản lỗi để đối chiếu, phục hồi vào đích mới, chạy smoke rồi mới đổi kết nối. Theo dõi /ready và OBS sau chuyển đổi.
