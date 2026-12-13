# Kiến trúc Character Counter

## Luồng thực thi

- `frontend/index.html` tải `src/main.jsx`. Router trong `src/app/` ghép màn hình từ `pages/` và `features/`. Dashboard và OBS cùng dùng hook danh mục. Admin nằm trong SPA. Không tạo `admin.html`.
- `frontend/src/shared/` chứa thành phần React, API client, i18n và tiện ích riêng cho trình duyệt. Alias `@/` trỏ tới `frontend/src/`. Module dùng chung giữa máy chủ và trình duyệt nằm tại `shared/` ở gốc. Các module này không đọc môi trường hay khởi tạo dịch vụ.
- `backend/src/bootstrap.mjs` chọn runtime. `start.mjs` kết nối MongoDB, khởi tạo repository và truyền dịch vụ vào `app.mjs`. Hàm `createApp` nhận dependency từ bên ngoài nên có thể chạy test HTTP với dữ liệu trong bộ nhớ.
- `app.mjs` thiết lập parser, xác thực, kiểm tra quyền, health, session, static và xử lý lỗi. Route reorder được đăng ký trước route `/:id` để Express không hiểu nhầm `reorder` là ID. Bốn module `http/` đăng ký các nhóm route theo đúng thứ tự. Logic nghiệp vụ và adapter lưu trữ nằm trong `modules/<domain>/`. Domain không import HTTP.
- `backend/legacy/` hỗ trợ rollback, công cụ vận hành và test tương thích. `npm run start:legacy` chọn backend này. `server/index.mjs` tiếp tục chuyển đến bootstrap cho dịch vụ cũ. `npm run start:rebuild` là bí danh tương thích.

## Cấu trúc trước và sau

Bảng này mô tả lần sắp xếp ngày 13/12/2026. Các bản mô tả trong [history](history/) lưu lại thiết kế ở thời điểm cũ.

| Trước | Sau | Trách nhiệm |
|---|---|---|
| `backend/src/app.mjs` | `app.mjs` và `backend/src/http/*-routes.mjs` | Ghép Express, nhóm catalog, quản trị, roster và bộ đếm |
| `shared/gameIds.js` và bảng alias trong read model | `shared/games/ids.js` | Chuẩn hóa mã game cho cả hai runtime và UI |
| Hai bản hằng số quyền | `shared/auth/capabilities.js` | Tên quyền chung, quyết định quyền vẫn ở server |
| `scripts/test-*.mjs` | `tests/contracts/*.test.mjs` và `tests/integration/isolated-start.mjs` | Hợp đồng và MongoDB tạm |
| `tests/*.mjs` và `scripts/e2e-local.mjs` | `tests/{architecture,integration,e2e,visual,support}/` | Kiểm tra liên module và công cụ hỗ trợ |
| `playwright.config.mjs` | `tests/e2e/playwright.config.mjs` | Playwright Test cho luồng điều hướng |
| `migrate_image_*.py` và `scripts/migrate-minimal.mjs` | `scripts/migrations/` | Migration có chủ đích, tách khỏi startup |
| `scripts/backup-*`, `verify-*` và `scripts/lib/` | `scripts/backup/` | Tạo, kiểm tra và đọc bản sao |
| `scripts/verify-archive.mjs` | Giữ đường dẫn cũ qua một import | Lệnh được hiển thị trong Admin |
| `scripts/doctor.mjs`, `set-user.mjs`, `audit-storage.mjs` | `scripts/ops/` | Vận hành hệ thống |
| `scripts/start-*.mjs` | `scripts/runtime/` | Chọn runtime tương thích |
| Hai file BAT ở gốc và `scripts/stream-dashboard.*` | `scripts/dev/` | Công cụ phát triển, chạy từ gốc repo |
| Báo cáo cũ ở gốc và trong `docs/` | `docs/history/` | Tư liệu lịch sử |
| ZIP, log, snapshot, ảnh QA | `artifacts/`, `backups/` và `.backups.local/` chỉ lưu ở máy | Không đưa vào bản phát hành |

## Build và triển khai

Render dùng thư mục gốc, `npm ci && npm run build`, `npm start` và `/ready`. Express phục vụ `dist/index.html`, `dist/assets/` và tài nguyên từ `frontend/public/`. Các URL ảnh, font và `/sw.js` là hợp đồng công khai. Tên file ảnh có thể được tạo động, vì vậy cần kiểm tra cả manifest và URL khi dọn tài nguyên.

Giữ một lockfile cho hai ứng dụng để duy trì cách cài đặt hiện tại. `frontend/preview/` có entry và Vite config riêng, xuất ra `dist-rebuild/`. Dùng `npm run dev:rebuild-web` và `npm run dev:rebuild-api` với biến `REBUILD_*` của môi trường riêng. Không dùng biến production để chạy test.
