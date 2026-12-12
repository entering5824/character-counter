# Character Counter

Ứng dụng web theo dõi kết quả gacha dành cho người chơi và streamer. Người dùng có thể ghi nhận lượt nhận nhân vật, trang bị và kết quả thắng/thua; streamer có thể hiển thị bộ đếm trên OBS. Ứng dụng hỗ trợ Zenless Zone Zero (`zzz`), Genshin Impact (`gi`), Honkai: Star Rail (`hsr`) và Wuthering Waves (`ww`).

## Công nghệ

- **Frontend:** React 19, Vite, React Router, Tailwind CSS, Motion và Recharts.
- **Backend:** Node.js, Express 5 và Zod.
- **Cơ sở dữ liệu:** MongoDB, sử dụng MongoDB Node.js driver.
- **Khác:** Supabase Storage cho hình ảnh khi được cấu hình, ESLint, Playwright và Sentry.

## Chức năng chính

- Đăng ký tài khoản người dùng, đăng nhập, duy trì phiên và đăng xuất.
- Theo dõi bộ đếm theo tài khoản và trò chơi; cập nhật kết quả nhân vật, trang bị và thống kê.
- Trang hồ sơ công khai và overlay cho OBS.
- Quản lý danh mục nhân vật, trang bị và hình ảnh; tìm kiếm, lọc, sắp xếp và thao tác hàng loạt trong khu vực phù hợp.
- Khu vực quản trị cho thống kê, vận hành và tài khoản, với quyền truy cập theo từng chức năng.
- Giao diện dành cho màn hình máy tính và điện thoại.

## Cài đặt

### Yêu cầu

- Node.js 20.19+ hoặc 22.12+ và npm.
- MongoDB có thể truy cập từ máy chạy ứng dụng; `mongosh` hữu ích khi khởi tạo cơ sở dữ liệu.
- Git nếu clone từ repository.

### 1. Lấy mã nguồn và cài dependencies

```bash
git clone <URL-repository>
cd character-counter
npm ci
```

Thay `<URL-repository>` bằng địa chỉ repository thực tế. Nếu đã có mã nguồn, mở thư mục dự án và chạy `npm ci`.

### 2. Cấu hình môi trường

Tạo file `.env` ở thư mục gốc:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=GachaCounter
SESSION_SECRET=REDACTED
PORT=8787

# Tùy chọn: cấu hình nơi lưu ảnh
# VITE_ASSET_BASE_URL=https://example.com/storage/v1/object/public/GachaCounter
# VITE_SUPABASE_URL=https://example.supabase.co
# VITE_SUPABASE_BUCKET=GachaCounter
# SUPABASE_SERVICE_ROLE_KEY=thay-bang-khoa-server
```

`MONGODB_URI` và `SESSION_SECRET` là bắt buộc; secret phải có ít nhất 32 ký tự. `MONGODB_DB` mặc định là `GachaCounter`, `PORT` mặc định là `8787`. Có thể cấu hình thêm `SESSION_TTL_SECONDS` (mặc định 28800 giây) và `REQUEST_BODY_LIMIT` (mặc định `2mb`). `SUPABASE_SECRET_KEY` cũng được hỗ trợ thay cho `SUPABASE_SERVICE_ROLE_KEY`. Không đưa `.env` hoặc khóa server vào Git; các biến `VITE_` được đưa vào frontend khi build và không được chứa bí mật.

Cấu hình TRUST_PROXY theo proxy thực tế. Ứng dụng không giới hạn tần suất đăng nhập hay API. /ready kiểm tra MongoDB. Restore thu hồi phiên hiện tại.

### 3. Chuẩn bị MongoDB

Tạo users, characters và scores trước khi khởi động backend tích hợp.

```javascript
use GachaCounter
db.createCollection('users')
db.createCollection('characters')
db.createCollection('scores')
```

Backup và restore cần MongoDB hỗ trợ transaction. Kiểm tra role admin đang hoạt động trước khi chuyển phiên bản.

Tạo tài khoản ban đầu sau khi cấu hình MongoDB và secret:

```bash
npm run user:set -- <ten-dang-nhap> <mat-khau> admin
```

Dùng `user` thay cho `admin` để cấp tài khoản thường. Lệnh này tạo **hoặc cập nhật** tài khoản cùng tên, lưu mật khẩu dạng chuỗi scrypt có tiền tố `scrypt-v1$` trong trường `password`, bỏ credential chuyển tiếp nếu có và thu hồi các phiên. Mật khẩu truyền qua dòng lệnh có thể xuất hiện trong lịch sử shell hoặc danh sách tiến trình. Tài khoản cũ dùng mật khẩu văn bản thuần được chuyển đổi có điều kiện khi đăng nhập; hai backend đọc được cả chuỗi scrypt này và credential object cũ.

## Chạy dự án

```bash
npm run dev
```

Vite thường chạy tại [http://localhost:5173](http://localhost:5173), backend tại [http://localhost:8787](http://localhost:8787). Nếu cổng 5173 đã được sử dụng, xem địa chỉ Vite in ra trong terminal. Vite chuyển tiếp `/api` tới backend ở cổng **8787**; nếu đổi `PORT`, cần điều chỉnh proxy trong `frontend/vite.config.js` khi phát triển.

Có thể chạy riêng trong hai terminal:

```bash
npm run dev:api
npm run dev:web
```

Build và chạy bản production:

```bash
npm run build
npm start
```

Express phục vụ frontend từ `dist/` cùng API tại cổng `PORT`. Các lệnh hữu ích khác:

- Sau `npm run build`, công cụ quản trị mới có tại `/admin.html`; route cài đặt, quản trị và hồ sơ công khai chuyển tới giao diện mới. Dashboard `/` và Overlay OBS `/obs/*` vẫn dùng các trang hiện tại.
- `npm start`, `npm run dev:api` và Render chạy backend viết lại với `MONGODB_URI`, `MONGODB_DB`, `SESSION_SECRET`, `PORT` và cấu hình Storage hiện có. Backend từ chối khởi động nếu thiếu các collection `users`, `characters`, `scores`. Dùng `npm run start:legacy` để rollback thủ công sang backend cũ; `npm run start:rebuild` được giữ làm bí danh tương thích.
- Có thể chạy frontend/backend viết lại độc lập bằng `npm run dev:rebuild-web` và `npm run dev:rebuild-api` với các biến `REBUILD_*` trỏ tới database thử riêng.

```bash
npm run test:architecture # Kiểm tra đường dẫn và entry point
npm run lint          # Kiểm tra mã nguồn
npm run test:rebuild  # Kiểm thử backend/frontend rebuild
npm run test:backend  # Kiểm thử hợp đồng backend cũ
npm test              # Cả hai bộ test, lint và build
npm run doctor        # Kiểm tra kết nối, collection và index MongoDB
npm run backup:data   # Xuất bản sao dữ liệu theo script của dự án
```

## Cấu trúc dự án

```text
character-counter/
├── frontend/
│   ├── public/                 # Ảnh, font và service worker
│   ├── src/
│   │   ├── app/                # Router và entry admin/preview
│   │   ├── features/           # Dashboard, OBS, admin, catalog, public…
│   │   ├── pages/              # Route adapters
│   │   ├── shared/             # API client, component, CSS, config, hooks
│   │   ├── assets/
│   │   └── main.jsx            # Entry React chính
│   ├── index.html
│   ├── admin.html              # Entry quản trị độc lập
│   ├── preview/               # Giao diện thử nghiệm cô lập
│   ├── jsconfig.json
│   └── vite.config.js
├── backend/
│   ├── src/                   # Express 5 chạy mặc định
│   │   ├── bootstrap.mjs      # Chọn runtime / rollback
│   │   ├── start.mjs          # Khởi tạo MongoDB, service và HTTP server
│   │   ├── app.mjs            # Express app và endpoint
│   │   ├── db/                # Index MongoDB
│   │   └── modules/           # auth, assets, catalog, counters,
│   │                          # management, public, read, roster
│   └── legacy/                # Backend cũ, chỉ chạy khi rollback
├── shared/                    # Mã thuần dùng được ở cả browser và Node
├── scripts/                   # Vận hành, backup và kiểm thử tương thích
├── tests/                     # Kiểm thử kiến trúc
├── docs/                      # Tài liệu kiến trúc và lịch sử
├── backups/                   # Snapshot có sẵn (giữ nguyên)
├── dist/                      # Output production (sinh khi build)
├── render.yaml
├── .env.example
├── package.json
└── package-lock.json
```

Một package npm gốc điều phối cả frontend và backend; không cần cài dependency hai lần. Vite lấy `frontend/` làm root, alias `@` trỏ đến `frontend/src/`, đọc biến `VITE_*` từ `.env` gốc và xuất build vào `dist/` gốc. Backend cũ được giữ để tương thích với script vận hành và rollback; không phải runtime mặc định. Chi tiết tại [docs/architecture.md](docs/architecture.md).

## Quản lý ảnh

Trong **Quản trị → Roster & Hình ảnh**, chọn game và mở **Quản lý ảnh** ở thư viện nhân vật hoặc weapon để xem, tải lên, thay nội dung tệp và xóa ảnh. Ảnh tải lên hỗ trợ PNG, JPEG, WebP, GIF và AVIF, tối đa 1 MB. Khi thay nội dung, tệp mới phải cùng định dạng và mọi nơi dùng đường dẫn cũ sẽ nhận ảnh mới; các bộ nhớ đệm có thể giữ ảnh cũ một thời gian. Chọn ảnh trên thẻ nhân vật để gán hoặc bỏ ảnh; khi thay ảnh weapon có thể giữ nguyên weapon đang liên kết. Xóa ảnh sẽ bị từ chối nếu một hồ sơ nhân vật, weapon hoặc manifest JSON trong thư mục `manifests` của bucket đang dùng đường dẫn đó. Nếu không thể đọc manifest, thao tác xóa cũng bị từ chối. Việc xóa vẫn làm hỏng các đường dẫn được lưu ở ứng dụng khác, nên cần kiểm tra các nơi sử dụng bên ngoài trước khi xóa.

Storage hiện giữ cấu trúc cũ theo game và loại ảnh để tương thích với các đường dẫn đã xuất bản. **Đồng bộ assets** đọc lại danh sách từ Supabase; khóa server chỉ được dùng ở backend. Việc di chuyển hoặc xóa thư mục Storage hàng loạt cần có bản sao lưu và kiểm tra cả các ứng dụng bên ngoài sử dụng URL công khai.

Chạy `npm run --silent audit:storage` để tạo báo cáo JSON chỉ đọc về ảnh nhân vật/weapon, các tham chiếu trong MongoDB và manifest, cùng đường dẫn rút gọn đề xuất. Báo cáo không di chuyển dữ liệu và không thể xác định các ứng dụng bên ngoài đang dùng URL. Kiểm tra lại báo cáo ngay trước khi lập kế hoạch chuyển đổi vì Storage và cơ sở dữ liệu có thể thay đổi.

Trước khi chuyển đổi dữ liệu, chạy `npm run backup:data` để sao lưu MongoDB và các ảnh đang được hồ sơ tham chiếu, rồi chạy `npm run backup:storage` để sao lưu toàn bộ bucket vào một thư mục mới trong `.backups.local`. Lệnh Storage kiểm tra mã băm của từng tệp và so sánh danh sách, phiên bản đối tượng trước/sau; nếu bucket thay đổi trong lúc chạy, bản sao được đánh dấu chưa hoàn tất. Có thể kiểm tra lại các tệp đã lưu bằng `npm run verify:storage-backup -- <thư-mục-sao-lưu>`. Hai bản sao được tạo riêng, không phải ảnh chụp đồng thời giữa MongoDB và Storage; cần đối chiếu lại trạng thái ngay trước khi chuyển đổi. Các bản sao chứa dữ liệu ứng dụng và không được đưa vào Git.

Backup MongoDB gồm ba collection, tối đa 44 MiB cho web. Giữ tệp ở nơi riêng tư. Cảnh báo tham chiếu cũ không chặn khôi phục.

Chạy node scripts/verify-archive.mjs combined.ndjson records.json để kiểm tra checksum và tách MongoDB cho màn hình xem trước. Kho ảnh chỉ bao gồm hai thư mục ảnh của mỗi game trong bucket đích.

## API

Các endpoint dưới đây là những điểm truy cập chính; runtime mặc định đăng ký endpoint trong `backend/src/app.mjs`; backend rollback dùng `backend/legacy/routes/`. Phần lớn API dùng tiền tố `/api`. Những endpoint yêu cầu đăng nhập nhận header `Authorization: Bearer <token>`; các endpoint quản trị còn kiểm tra quyền tương ứng. Có thể chỉ định game bằng query `game` hoặc header `X-Game` (`zzz`, `gi`, `hsr`, `ww`), tùy endpoint.

| Method | Endpoint | Mục đích | Quyền |
|---|---|---|---|
| GET | `/health` | Kiểm tra trạng thái HTTP | Công khai |
| GET | `/ready` | Kiểm tra kết nối MongoDB | Công khai |
| POST | `/api/auth/login` | Đăng nhập, trả về user và token | Công khai |
| POST | `/api/auth/register` | Đăng ký tài khoản người dùng | Công khai, có giới hạn số lần gửi |
| GET | `/api/auth/session` | Lấy phiên hiện tại | Đăng nhập |
| POST | `/api/auth/logout` | Thu hồi phiên | Đăng nhập |
| GET | `/api/characters?game=zzz` | Lấy danh mục nhân vật | Công khai |
| GET | `/api/state?game=zzz` | Lấy trạng thái bộ đếm | Đăng nhập; OBS có cơ chế truy cập riêng |
| PATCH | `/api/main` | Cập nhật trạng thái chính | Đăng nhập |
| POST | `/api/counters/mutate` | Thay đổi bộ đếm | Đăng nhập |
| GET | `/api/public/stats` | Thống kê công khai | Công khai |
| GET | `/api/public/profiles/:owner/:game` | Hồ sơ công khai | Công khai |
| GET, POST | `/api/settings/characters` | Danh sách và tạo nhân vật | Quyền settings |
| PATCH, DELETE | `/api/settings/characters/:id` | Sửa hoặc xóa nhân vật | Quyền settings |
| GET, POST | `/api/admin/roster-assets`, `/api/admin/roster-assets/sync` | Xem và quét thư viện ảnh | Quyền catalog |
| POST | `/api/admin/roster-assets/upload`, `/api/admin/roster-assets/replace`, `/api/admin/roster-assets/delete` | Tải lên, thay tệp và xóa ảnh Storage | Quyền catalog |
| PATCH | `/api/admin/roster-assets/:id` | Gán ảnh nhân vật hoặc weapon | Quyền catalog |
| GET | `/api/admin/analytics/summary` | Thống kê quản trị | Quyền analytics |
| GET | `/api/admin/users` | Danh sách tài khoản | Quyền control |
| GET | `/api/admin/ops/health` | Thông tin vận hành | Quyền operations |

Ví dụ đăng nhập:

```http
POST /api/auth/login
Content-Type: application/json

{"username":"example","password":"example-password"}
```

Phản hồi thành công có dạng `{"user": {...}, "token": "..."}`. Dùng token cho các yêu cầu tiếp theo. Ví dụ kiểm tra sức khỏe:

```http
GET /health
```

```json
{"ok": true}
```

## Sử dụng

1. Nhận tài khoản từ quản trị viên hoặc tạo tài khoản cho môi trường của mình như hướng dẫn trên.
2. Truy cập website, đăng nhập và chọn trò chơi.
3. Ghi nhận kết quả trên dashboard; cấu hình danh mục và hình ảnh nếu tài khoản có quyền.
4. Mở hồ sơ công khai tại `/u/<ten-dang-nhap>/<game>` hoặc sử dụng trang `/obs/<game>` để thiết lập overlay OBS theo giao diện ứng dụng.
5. Tài khoản có quyền quản trị có thể truy cập các mục thống kê, vận hành và danh mục trong khu vực quản trị.

Dự án không cung cấp tài khoản demo cố định hay ảnh chụp giao diện trong README này.

## Triển khai

Repository có sẵn `render.yaml` cho Render: build bằng `npm ci && npm run build`, chạy bằng `npm start`, kiểm tra `/ready`. Tạo web service từ repository, cấu hình MongoDB và các biến môi trường trong Render; `SESSION_SECRET` có thể được Render tạo theo cấu hình. Đặt các biến `VITE_` trước bước build để frontend nhận đúng cấu hình. Nếu sử dụng Supabase Storage, cấu hình URL, bucket và khóa server tương ứng.

Đóng tab cũ, đối chiếu hàng đợi và dừng ghi trước khi chuyển phiên bản. Không tự gửi lại thao tác đếm khi mất phản hồi. Đối chiếu số đã lưu trước khi đếm tiếp.

Với VPS hoặc nền tảng Node.js khác, cài dependencies, build, đặt biến môi trường rồi chạy lệnh backend đã chọn; đảm bảo dịch vụ nhận cổng qua `PORT`, MongoDB cho phép kết nối và reverse proxy/HTTPS được cấu hình phù hợp. Static hosting đơn thuần không chạy được Express: cần backend Node.js riêng và cấu hình định tuyến `/api` phù hợp. Backend mới đã là lệnh khởi động mặc định; vẫn cần xác minh trên MongoDB/Storage staging trước khi xem là đã xác nhận triển khai.

## Thành viên và đóng góp

File [LICENSE](LICENSE) ghi nhận bản quyền của **HxR_Entering**. Repository hiện không cung cấp danh sách thành viên hoặc phân chia công việc đầy đủ.

Để đóng góp, hãy tạo nhánh riêng, mô tả thay đổi và kiểm tra bằng `npm test` hoặc các bài kiểm tra phù hợp trước khi mở pull request. Không commit thông tin đăng nhập, dữ liệu cá nhân hoặc file `.env`; ghi rõ các thay đổi cấu hình và migration trong mô tả.

## Giấy phép

Dự án sử dụng giấy phép [MIT](LICENSE).

## Chuyển dữ liệu có kiểm soát

Dùng SUPABASE_URL và SUPABASE_SECRET_KEY trên backend cho gachaCharacterCounter. Giữ ASSET_CUTOVER chưa đặt đến khi đã kiểm tra staging, URL công khai và toàn bộ ảnh. Giữ nguyên cấu hình nguồn đọc cũ.

Đặt MIGRATION_URI và MIGRATION_DB riêng cho từng môi trường. Chạy node scripts/migrate-minimal.mjs paths plan.json hoặc thay paths bằng cleanup với tệp riêng. Giữ kế hoạch ngoài repository ở nơi bảo mật vì có thể chứa dữ liệu gốc. Xem lại mọi đường dẫn, checksum, tệp thiếu và index. Thử restore bản sao đầy đủ trên môi trường cô lập trước khi xin duyệt.

Dừng mọi ghi, kiểm tra lại đích và sao lưu. Chỉ sau khi được duyệt mới đặt CONFIRM_DATABASE, APPROVED_PLAN_SHA256 và VERIFIED_BACKUP_SHA256 rồi thêm apply vào lệnh trên. Digest bản sao là xác nhận của người vận hành. Chỉ đặt ASSET_CUTOVER=gachaCharacterCounter sau khi cập nhật đường dẫn trong cửa sổ bảo trì. Kiểm tra Home, OBS và Admin trước khi mở ghi. Để quay lại, dừng ghi, dùng rollback với cùng tệp theo thứ tự ngược, gỡ ASSET_CUTOVER và khôi phục phiên bản trước. Nếu có xung đột, dùng bản sao đã kiểm chứng.
