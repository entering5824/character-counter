# Kiến trúc Character Counter

## Quy ước

- `frontend/`: React 19 + Vite + React Router, Tailwind CSS 4, Motion, Recharts. Tổ chức feature-first, tránh chia nhỏ máy móc. `src/app` là routing/entry, `src/pages` là route adapter, `src/features` là nghiệp vụ và màn hình, `src/shared` là tiện ích UI/API. `src/shared/management` giữ adapter API và CSS được dùng bởi admin, public và preview. Preview chỉ là môi trường thử nghiệm, không thay dashboard thật.
- `backend/src/`: Node.js ESM, Express 5, Zod, MongoDB driver. Tổ chức theo domain, mỗi module giữ service, repository, validation hiện có và test liên quan. `app.mjs` ghép các endpoint, `start.mjs` kết nối DB và inject dependency; `bootstrap.mjs` chọn runtime. `db/` giữ index. Không đổi logic nghiệp vụ trong đợt chuyển thư mục này.
- `backend/legacy/`: mã cũ được giữ nguyên vai trò rollback; script backup, doctor và user:set vẫn dùng các helper tương thích từ đây. Không phát triển tính năng mới trong thư mục này.
- `shared/gameIds.js`: tiện ích JavaScript thuần, không import React, Express hoặc cấu hình bí mật. Backend legacy và frontend cùng sử dụng; tránh phụ thuộc backend vào UI.
- Tests unit/contract hiện hữu được giữ; kiểm tra kiến trúc mới nằm ở `tests/`. Các script vận hành và contract cũ nằm trong `scripts/`.

## Bảng chuyển đổi

| Trước | Sau |
|---|---|
| `src/`, `public/` | `frontend/src/`, `frontend/public/` |
| `index.html`, `admin.html`, `vite.config.js`, `jsconfig.json` | `frontend/` |
| `rebuild/web/src/admin/` | `frontend/src/features/admin/` |
| `rebuild/web/src/PublicApp.jsx`, `public.css` | `frontend/src/features/public/` |
| `rebuild/web/src/App.jsx` | `frontend/src/features/preview/PreviewApp.jsx` |
| `rebuild/web/src/api.js`, styles, pending mutation | `frontend/src/shared/management/` |
| `rebuild/web/src/main.jsx`, `admin-main.jsx` | `frontend/src/app/preview-main.jsx`, `admin-main.jsx` |
| `rebuild/web/` HTML và Vite config thử nghiệm | `frontend/preview/` |
| `rebuild/server/` | `backend/src/` (`modules/`, `db/`) |
| `server/` | `backend/legacy/`, riêng bootstrap → `backend/src/bootstrap.mjs` |
| `src/shared/lib/gameIds.js` | `shared/gameIds.js` |
| `rebuild/README.md` | `docs/architecture-history.md` |

## Chạy và triển khai

Từ thư mục gốc: `npm ci`, tạo `.env` từ `.env.example` và điền cấu hình an toàn, `npm run dev`. `npm run build && npm start` tạo và phục vụ `dist/index.html`, `dist/admin.html` và `dist/assets` qua Express. Giữ Render config, đường dẫn API, route React, URL ảnh và service worker. `npm run start:legacy` rollback thủ công; `npm run dev:rebuild-api` và `npm run dev:rebuild-web` tiếp tục là tên script tương thích, sử dụng DB thử riêng `REBUILD_*`. `npm run build:rebuild-web` xuất vào `dist-rebuild/`, không thay thế production build.

## Kiểm thử và an toàn

- `npm run test:architecture`: kiểm tra entry point, tham chiếu nội bộ, ranh giới backend/frontend và dependency khai báo.
- `npm run test:rebuild`, `npm run test:backend`, `npm run lint`, `npm run build`, `npm run build:rebuild-web`: kiểm tra đầy đủ sau khi cài dependency.
- `npm run test:e2e`: script Playwright cũ dùng HTTP fixture; cần cài Chromium bằng `npx playwright install chromium`. Không kết nối production DB.
- Không chạy migration, không đổi collection, không chỉnh ảnh Storage và không truy cập database thật trong lần chuyển này. Kiểm thử staging trước khi deploy.
- Chưa tách workspace npm riêng để giữ một lockfile, lệnh cài đặt và cách triển khai Render hiện tại. `lucide-react` và `playwright` được khai báo trực tiếp theo phiên bản đã resolve trong lockfile vì có import trực tiếp.
