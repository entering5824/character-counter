# API Specification — Giao thức HTTP

[Mục lục](../README.md)

## Quy ước
Gửi JSON với Content-Type application/json cho thao tác ghi JSON. Đường dẫn tính từ cùng origin. Thay :game bằng gi, hsr, zzz hoặc ww. Mã hóa từng tham số đường dẫn. Tuyến phụ thuộc dịch vụ có thể không được đăng ký khi tính năng tắt.

### Phiên
POST /api/auth/login nhận username, password và turnstileToken khi cần. Với X-Session-Mode bằng browser hoặc remember, phản hồi {user, token} kèm cookie HttpOnly. Dùng `Authorization: Bearer <token>` cùng cookie trên những yêu cầu tiếp theo. Token trong chế độ này là tham chiếu. GET /api/auth/session trả {user}. DELETE /api/account cần username và password.

|POST dưới /api/auth/password/|Trường JSON|Kết quả|
|---|---|---|
|code|password là mật khẩu hiện tại|Trả code mới, thay mã cũ|
|change|password hiện tại và newPassword|Vô hiệu phiên cũ và mã khôi phục|
|recover|username, password chứa mã khôi phục, newPassword|Đổi mật khẩu và thu hồi mã|

newPassword dài 8–500 ký tự và phải khác giá trị password đã gửi. Không ghi log thân yêu cầu hoặc mã trả về.

### Ghi và đọc lại
~~~http
POST /api/counters/mutate HTTP/1.1
Content-Type: application/json
Authorization: Bearer <token>

{"game":"gi","counterId":"default","key":"win","delta":1,"clientMutationId":"demo_001"}
~~~

Phản hồi thành công gồm ok, applied, revision và updatedAt. Khi mất phản hồi, giữ nguyên mã để thử lại. Với nhân vật hoặc trang bị, dùng slug hợp lệ và entityType character hoặc equipment. delta là số nguyên khác 0. Điểm thông thường giới hạn 0–99999. blas chỉ dành cho GI.

- GET /api/state?game=gi&counterId=default đọc snapshot của phiên. Khi không có phiên, cần X-View: obs và owner qua query hoặc X-Owner. Phiên hợp lệ được ưu tiên hơn owner.
- POST /api/counters/reset nhận ví dụ {"game":"gi","scope":"summary","expectedRevision":7,"clientMutationId":"reset_008"}. Thay 7 bằng phiên bản vừa đọc. Với selection, gửi thêm keys. Kết quả gồm ok, revision và updatedAt.
- GET /api/counters/events?game=gi&limit=100 nhận limit từ 1 đến 500. Truyền next đã mã hóa vào before cho đến khi next bằng null.
- GET /api/obs/events?owner=demo&game=gi mở text/event-stream. ready và changed báo cần đọc lại. heartbeat phát mỗi 15 giây khi sẵn sàng.
- PATCH /api/main nhận scores hoặc selected. Gửi selected cần settings và expectedPoolRevision. Tránh gửi gộp nếu cần tính nguyên tử giữa roster và điểm.

### Lỗi
Đọc trường error khi có. 400 yêu cầu sai, 401 cần đăng nhập, 403 thiếu quyền hoặc xác nhận sai, 404 tài nguyên không có, 409 cần đối chiếu trạng thái, 429 cần chờ, 503 dịch vụ chưa sẵn sàng. Tránh tự gửi lại reset với revision mới.

## Danh mục tuyến và mã xử lý
Cột quyền ghi mức truy cập tối thiểu. Các quyền riêng đều cần phiên. Tuyến công khai vẫn có thể yêu cầu xác minh.

|HTTP|Đường dẫn|Quyền|Chi tiết đầu vào và phản hồi|
|---|---|---|---|
|DELETE|`/api/account`|Phiên|[Handler](../backend/src/app.mjs)|
|GET|`/api/account/export`|Phiên|[Handler](../backend/src/app.mjs)|
|GET|`/api/admin/analytics/measurements`|analytics|[Handler](../backend/src/http/measurements.mjs)|
|GET|`/api/admin/analytics/summary`|analytics|[Handler](../backend/src/http/management-routes.mjs)|
|GET|`/api/admin/assets`|Catalog|[Handler](../backend/src/http/roster-routes.mjs)|
|DELETE|`/api/admin/assets`|Catalog|[Handler](../backend/src/http/roster-routes.mjs)|
|PUT|`/api/admin/assets/replace`|Catalog|[Handler](../backend/src/http/roster-routes.mjs)|
|POST|`/api/admin/equipment-links/bulk/apply`|Catalog|[Handler](../backend/src/http/catalog-routes.mjs)|
|POST|`/api/admin/equipment-links/bulk/preview`|Catalog|[Handler](../backend/src/http/catalog-routes.mjs)|
|GET|`/api/admin/moderation/owners`|Control|[Handler](../backend/src/http/management-routes.mjs)|
|PATCH|`/api/admin/moderation/owners/:username`|Control|[Handler](../backend/src/http/management-routes.mjs)|
|GET|`/api/admin/ops/archive`|Operations|[Handler](../backend/src/http/management-routes.mjs)|
|GET|`/api/admin/ops/backup`|Operations|[Handler](../backend/src/http/management-routes.mjs)|
|POST|`/api/admin/ops/backup/preview-restore`|Operations|[Handler](../backend/src/http/management-routes.mjs)|
|POST|`/api/admin/ops/backup/restore`|Operations|[Handler](../backend/src/http/management-routes.mjs)|
|GET|`/api/admin/ops/health`|operations|[Handler](../backend/src/http/management-routes.mjs)|
|GET|`/api/admin/ops/records`|Operations|[Handler](../backend/src/http/management-routes.mjs)|
|GET|`/api/admin/roster`|Catalog|[Handler](../backend/src/http/roster-routes.mjs)|
|PATCH|`/api/admin/roster-assets/:id`|Catalog|[Handler](../backend/src/http/roster-routes.mjs)|
|PATCH|`/api/admin/roster-assets/selection/:game`|Catalog|[Handler](../backend/src/http/roster-routes.mjs)|
|POST|`/api/admin/roster-assets/upload`|Catalog|[Handler](../backend/src/http/roster-routes.mjs)|
|GET|`/api/admin/users`|Control|[Handler](../backend/src/http/management-routes.mjs)|
|POST|`/api/admin/users`|Control|[Handler](../backend/src/http/management-routes.mjs)|
|POST|`/api/admin/users/:username/password`|Control|[Handler](../backend/src/http/management-routes.mjs)|
|GET|`/api/admin/users/inactive`|Control|[Handler](../backend/src/http/management-routes.mjs)|
|DELETE|`/api/admin/users/inactive`|Control|[Handler](../backend/src/http/management-routes.mjs)|
|POST|`/api/auth/login`|Công khai|[Handler](../backend/src/app.mjs)|
|POST|`/api/auth/logout`|Phiên|[Handler](../backend/src/app.mjs)|
|POST|`/api/auth/password/change`|Phiên|[Handler](../backend/src/app.mjs)|
|POST|`/api/auth/password/code`|Phiên|[Handler](../backend/src/app.mjs)|
|POST|`/api/auth/password/recover`|Công khai|[Handler](../backend/src/app.mjs)|
|POST|`/api/auth/register`|Công khai|[Handler](../backend/src/app.mjs)|
|GET|`/api/auth/session`|Phiên|[Handler](../backend/src/app.mjs)|
|GET|`/api/characters`|Công khai|[Handler](../backend/src/http/counters-routes.mjs)|
|GET|`/api/counters/events`|Phiên|[Handler](../backend/src/http/counters-routes.mjs)|
|POST|`/api/counters/mutate`|Phiên|[Handler](../backend/src/http/counters-routes.mjs)|
|POST|`/api/counters/reset`|Phiên|[Handler](../backend/src/http/counters-routes.mjs)|
|PATCH|`/api/main`|Phiên|[Handler](../backend/src/http/counters-routes.mjs)|
|POST|`/api/measurements`|Công khai|[Handler](../backend/src/http/measurements.mjs)|
|GET|`/api/obs/events`|Công khai|[Handler](../backend/src/app.mjs)|
|GET|`/api/public/profiles/:owner/:game`|Công khai|[Handler](../backend/src/http/management-routes.mjs)|
|GET|`/api/public/stats`|Công khai|[Handler](../backend/src/http/management-routes.mjs)|
|GET|`/api/settings/assets`|Settings|[Handler](../backend/src/http/roster-routes.mjs)|
|DELETE|`/api/settings/assets`|Settings|[Handler](../backend/src/http/roster-routes.mjs)|
|POST|`/api/settings/assets/upload`|Settings|[Handler](../backend/src/http/roster-routes.mjs)|
|GET|`/api/settings/characters`|Settings|[Handler](../backend/src/http/catalog-routes.mjs)|
|POST|`/api/settings/characters`|Settings|[Handler](../backend/src/http/catalog-routes.mjs)|
|PATCH|`/api/settings/characters/:id`|Settings|[Handler](../backend/src/http/catalog-routes.mjs)|
|POST|`/api/settings/characters/bulk/apply`|Settings|[Handler](../backend/src/http/catalog-routes.mjs)|
|POST|`/api/settings/characters/bulk/preview`|Settings|[Handler](../backend/src/http/catalog-routes.mjs)|
|POST|`/api/settings/characters/import/apply`|Settings|[Handler](../backend/src/http/catalog-routes.mjs)|
|POST|`/api/settings/characters/import/preview`|Settings|[Handler](../backend/src/http/catalog-routes.mjs)|
|PATCH|`/api/settings/characters/reorder`|Settings|[Handler](../backend/src/app.mjs)|
|GET|`/api/settings/roster`|Settings|[Handler](../backend/src/http/roster-routes.mjs)|
|PATCH|`/api/settings/roster/:game`|Settings|[Handler](../backend/src/http/roster-routes.mjs)|
|GET|`/api/state`|Phiên hoặc OBS|[Handler](../backend/src/http/counters-routes.mjs)|
|GET|`/health`|Công khai|[Handler](../backend/src/app.mjs)|
|GET|`/ready`|Công khai|[Handler](../backend/src/app.mjs)|
|GET|`/status`|Công khai|[Handler](../backend/src/app.mjs)|
