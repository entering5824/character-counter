<div align="center">

# Character Counter

**Gacha Tracker & OBS Overlay for Streamers**

Theo dõi kết quả gacha, thống kê tỷ lệ thắng/thua và hiển thị bộ đếm trực tiếp trên livestream.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Database-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![OBS](https://img.shields.io/badge/OBS-Browser%20Source-302E31?logo=obsstudio&logoColor=white)](https://obsproject.com/)
[![License](https://img.shields.io/badge/License-MIT-blue)](LICENSE)

[Giới thiệu](#giới-thiệu) · [Tính năng](#tính-năng) · [OBS Overlay](#obs-overlay) · [Cài đặt](#cài-đặt) · [Tài liệu](#tài-liệu)

</div>

## Giới thiệu

**Character Counter** là ứng dụng web dành cho người chơi và streamer gacha, được phát triển nhằm thay thế việc ghi chép kết quả thủ công bằng Notepad hoặc các bộ đếm rời rạc.

Người dùng có thể cập nhật kết quả nhân vật, trang bị và tỷ lệ thắng/thua ngay trên Dashboard. Streamer có thể đưa bộ đếm lên livestream thông qua OBS Browser Source mà không cần tự thiết kế overlay riêng.

Đây là dự án cá nhân được phát triển bởi **[Entering](https://github.com/entering5824)**, hướng đến việc xây dựng một công cụ miễn phí, hữu ích cho cộng đồng gacha.

## Trò chơi hỗ trợ

| Trò chơi | Mã game | Trang bị |
| :--- | :---: | :--- |
| Genshin Impact | `gi` | Weapon |
| Honkai: Star Rail | `hsr` | Light Cone |
| Zenless Zone Zero | `zzz` | W-Engine |
| Wuthering Waves | `ww` | Weapon |

## Tính năng

### Dashboard

- Theo dõi kết quả gacha nhân vật và trang bị theo từng trò chơi.
- Cập nhật bộ đếm thắng/thua, tỷ lệ thắng và các kết quả Double, Triple.
- Lưu trạng thái bộ đếm theo tài khoản và trò chơi.
- Giao diện hỗ trợ máy tính và điện thoại.

### Streamer & OBS

- Tích hợp trực tiếp với OBS Browser Source.
- Overlay theo từng trò chơi và tài khoản.
- Hiển thị thống kê gacha trên livestream.
- URL overlay thống nhất, không cần tạo nguồn riêng cho từng ngôn ngữ.

### Hồ sơ & tài khoản

- Đăng ký, đăng nhập và quản lý phiên đăng nhập.
- Hồ sơ công khai để chia sẻ thống kê theo trò chơi.

### Administration

- Quản lý danh mục nhân vật, trang bị, roster và hình ảnh.
- Tìm kiếm, lọc, sắp xếp và thao tác hàng loạt tại các khu vực hỗ trợ.
- Quản lý tài khoản, thống kê và trạng thái vận hành.
- Phân quyền quản trị theo từng chức năng.
- Tích hợp Supabase Storage để quản lý hình ảnh khi được cấu hình.

## OBS Overlay

1. Đăng nhập vào Character Counter và chọn trò chơi.
2. Thiết lập bộ đếm trên Dashboard và sao chép URL overlay từ giao diện.
3. Trong OBS Studio, thêm nguồn **Browser** và dán URL đã sao chép.
4. Điều chỉnh kích thước nguồn phù hợp với bố cục livestream.
5. Cập nhật kết quả gacha từ Dashboard trong quá trình livestream.

Ví dụ cấu trúc URL (địa chỉ minh họa trên môi trường local):

```text
http://localhost:8787/obs/gi?stats=1&engines=1&owner=demo
```

Tham số và tài khoản thực tế được xác định từ URL do Dashboard cung cấp. `demo` chỉ là giá trị minh họa, không phải tài khoản demo có sẵn.

Overlay sử dụng các nhãn `WIN`, `LOSS`, `RATE`, `DOUBLE`, `TRIPLE` độc lập với ngôn ngữ Dashboard. Các URL cũ `/en/obs/:game` được chuyển hướng và giữ nguyên query parameters.

## Công nghệ

| Layer | Technology |
| :--- | :--- |
| Frontend | React 19, Vite, React Router |
| UI & Motion | Tailwind CSS, Motion |
| Backend | Node.js, Express 5, Zod |
| Database | MongoDB, MongoDB Node.js Driver |
| Image Storage | Supabase Storage (tùy chọn) |
| Quality Assurance | ESLint, TypeScript (checkJs), Playwright |
| Deployment | Render, Node.js hosting hoặc VPS |

## Cài đặt

### 1. Yêu cầu hệ thống

- Node.js **22.12+** và npm (CI sử dụng Node 22).
- MongoDB có thể truy cập từ máy chạy ứng dụng.
- Git và `mongosh` để clone, khởi tạo cơ sở dữ liệu.

### 2. Clone repository

```bash
git clone https://github.com/entering5824/character-counter.git
cd character-counter
npm ci
```

### 3. Cấu hình môi trường

Tạo file `.env` tại thư mục gốc:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=GachaCounter
SESSION_SECRET=replace-with-a-random-secret-at-least-32-characters
PORT=8787

# Optional image storage configuration
# VITE_ASSET_BASE_URL=https://example.com/storage/v1/object/public/GachaCounter
# VITE_SUPABASE_URL=https://example.supabase.co
# VITE_SUPABASE_BUCKET=GachaCounter
# SUPABASE_SERVICE_ROLE_KEY=replace-with-server-key
```

`MONGODB_URI` và `SESSION_SECRET` là bắt buộc. Thay secret minh họa bằng giá trị ngẫu nhiên dài ít nhất 32 ký tự. Không commit `.env`, khóa server hoặc dữ liệu sao lưu; không đặt bí mật trong biến `VITE_`.

Xem [tài liệu vận hành](docs/operations.md) để cấu hình Storage, reverse proxy, Turnstile và các tùy chọn bổ sung.

### 4. Khởi tạo MongoDB

Mở `mongosh` kết nối đến đúng MongoDB đã cấu hình, sau đó tạo ba collection bắt buộc nếu chưa tồn tại:

```javascript
use GachaCounter
db.createCollection('users')
db.createCollection('characters')
db.createCollection('scores')
```

Nếu thay đổi `MONGODB_DB`, sử dụng tên database tương ứng. Các thao tác backup/restore yêu cầu MongoDB hỗ trợ transaction.

### 5. Tạo tài khoản quản trị

```bash
npm run user:set -- <ten-dang-nhap> <mat-khau> admin
```

Thay các placeholder bằng thông tin tài khoản thực tế. Có thể dùng role `user` để tạo tài khoản thông thường. Lệnh sẽ tạo hoặc cập nhật tài khoản cùng tên và thu hồi phiên hiện tại. Mật khẩu trên dòng lệnh có thể xuất hiện trong lịch sử shell hoặc danh sách tiến trình.

### 6. Chạy ứng dụng

```bash
npm run dev
```

| Service | Default URL |
| :--- | :--- |
| Frontend | http://localhost:5173 |
| Backend | http://localhost:8787 |

Có thể chạy riêng frontend và backend bằng `npm run dev:web` và `npm run dev:api` trong hai terminal. Nếu đổi cổng backend, cấu hình `VITE_DEV_API_TARGET` tương ứng.

### Production

```bash
npm run build
npm start
```

Express phục vụ frontend từ `dist/` và API trên cổng `PORT`. Repository hỗ trợ triển khai qua `render.yaml`; health check sử dụng `/ready`. Kiểm tra cấu hình bảo mật, MongoDB và Storage trên staging trước khi đưa vào production.

## Cấu trúc dự án

```text
character-counter/
├── frontend/   # React application, public assets, Vite configuration
├── backend/    # Express API, domain modules, legacy rollback
├── shared/     # Shared game codes and permissions
├── server/     # Render-compatible entry point
├── scripts/    # Operations, backup, migrations, utilities
├── config/     # Type-check configuration
├── tests/      # Architecture, contract, integration and E2E tests
└── docs/       # Technical documentation
```

Một npm package tại thư mục gốc điều phối cả frontend và backend.

## Kiểm thử

| Command | Description |
| :--- | :--- |
| `npm test` | Kiến trúc, unit, integration, contract, lint, type check và build |
| `npm run check` | Bổ sung preview, E2E và kiểm tra trình duyệt |
| `npm run lint:files` | Kiểm tra file nhạy cảm trong Git index |

Xem [hướng dẫn kiểm thử](docs/testing.md) để thiết lập Chromium và MongoDB dành riêng cho testing.

## Tài liệu

| Document | Nội dung |
| :--- | :--- |
| [Architecture](docs/architecture.md) | Kiến trúc hệ thống và routing |
| [Testing](docs/testing.md) | Quy trình kiểm thử |
| [Registration Security](docs/registration-security.md) | Bảo mật đăng ký tài khoản |
| [Operations](docs/operations.md) | Cấu hình, API, Storage, backup, migration và rollback |
| [Contributing](docs/contributing.md) | Quy ước đóng góp mã nguồn |

## Đóng góp

Mọi đề xuất cải thiện, báo cáo lỗi và đóng góp mã nguồn đều có thể gửi qua GitHub Issues hoặc Pull Requests.

Khi đóng góp, tạo branch riêng, mô tả rõ thay đổi và chạy các bài kiểm thử phù hợp. Không commit thông tin xác thực, dữ liệu cá nhân hoặc file môi trường.

## Giấy phép

Mã nguồn dự án được phát hành theo giấy phép [MIT](LICENSE). Bản quyền theo file LICENSE thuộc **HxR_Entering**.

Character Counter là dự án độc lập của cộng đồng, không phải sản phẩm chính thức của các nhà phát hành trò chơi được hỗ trợ. Tên, hình ảnh và tài nguyên trò chơi thuộc về các chủ sở hữu tương ứng.

---

<div align="center">

**Developed by [Entering](https://github.com/entering5824)**

Built for the gacha community.

</div>
