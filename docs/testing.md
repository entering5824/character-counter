# Kiểm thử Character Counter

## Cài đặt

Chạy từ gốc repo. CI dùng Node 22, npm, Python 3 và Chromium của Playwright. Có thể chạy bộ kiểm tra thông thường mà không cần `.env`, MongoDB hoặc bản sao dữ liệu cá nhân.

```sh
npm ci
npx playwright install chromium
npm run check
npm run test:migrations
```

| Lệnh | Phạm vi |
|---|---|
| `npm run test:architecture` | Entry, alias, import, biên module, lockfile, đường dẫn CLI, tài nguyên OBS và Render |
| `npm run test:unit` | Các test cạnh module frontend, backend và index, gồm cả test với HTTP giả lập |
| `npm run test:integration` | Express, session, quyền, hàng đợi và đồng bộ danh mục qua Vite |
| `npm run test:backend` | Hợp đồng rollback, Storage giả lập, service worker và backup |
| `npm run test:rebuild` | Bí danh chạy unit và integration |
| `npm run typecheck` | TypeScript checkJs không phát sinh file, dùng WebWorker riêng cho sw.js |
| `npm test` | Kiến trúc, unit, tích hợp, contract, lint, typecheck và build production |
| `npm run check` | npm test, build preview, test:e2e, test:browser và test:smoke |
| `npm run test:migrations` | Python unittest về đường dẫn ảnh, không gọi hàm main hay kết nối MongoDB |

## Trình duyệt

- `npm run test:e2e` khởi động Vite và Express fixture ở loopback trên cổng 15173 và 18787. Đăng nhập, chuyển game, kiểm tra hàng đợi offline với hai tab, reset, undo, Admin, OBS và đổi tài khoản. Không cần chạy `npm run dev`.
- Chạy `npm run build` trước khi chạy riêng `npm run test:browser` hoặc `npm run test:smoke`. Nhóm browser kiểm tra ngôn ngữ, dashboard và OBS trên bản build. Nhóm smoke dùng Playwright Test tại cổng 4173, kiểm tra điều hướng và tải lại ở 390 và 1366 px. Chỉ định `QA_DIR` bên ngoài repo để lưu ảnh. Script Playwright độc lập hỗ trợ `PLAYWRIGHT_CHANNEL`. Cấu hình smoke hỗ trợ `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.
- Test 409 phải chờ lần đọc phục hồi hoàn tất trước khi giữ request tiếp theo để kiểm tra timeout. Không giảm thời gian chờ lưu của ứng dụng.

## MongoDB tạm và đường dẫn triển khai

Sau khi build, chạy `npm run test:mongo -- "<đường dẫn đến mongod>"`. Nếu không truyền tham số, test tìm `MONGOD_BINARY` rồi `mongod` trên PATH. Chỉ truyền chương trình mongod tin cậy. Không truyền URI.

Test khởi động replica set một node trên loopback, xác minh dbPath, chọn database ngẫu nhiên và cung cấp cấu hình riêng cho process con. Test chạy startup, kiểm tra index, export, restore và cleanup theo thứ tự dry-run, apply, rollback trong DB tạm. Sau đó khởi động `server/index.mjs` với `LOCAL_PREVIEW=1` để kiểm tra readiness, API, trang chủ, Admin và OBS. Thư mục dbPath trong thư mục tạm của hệ điều hành có thể còn lại sau test.

## Kiểm tra ảnh mở rộng

Các lệnh dưới đây dùng fixture riêng của người phát triển, tách khỏi CI để clone sạch không cần dữ liệu hoặc khóa thật. Dùng đường dẫn tuyệt đối. Ưu tiên dữ liệu đã loại thông tin cá nhân.

- `QA_ROSTER` trỏ đến JSON roster có `documents`. `QA_STORAGE` trỏ tới thư mục chứa manifest.json và objects. `QA_WEAPONS` trỏ tới fixture BSON có mảng records. Chạy `npm run test:visual` để thử bố cục, cập nhật điểm và ảnh trang bị WW cho bốn game. Cả ba fixture được đọc từ đĩa.
- `QA_ART` trỏ tới thư mục ảnh phụ trợ (mặc định `artifacts/fidelity`). Chạy `npm run test:fidelity -- "<thư mục ảnh chuẩn>" current --production` với `QA_ROSTER`. Ảnh chuẩn mang tên `image-1.png` đến `image-5.png`. Ảnh đối chiếu và scores.json được lưu trong `QA_DIR/fidelity/current/`. Mỗi ảnh phải vượt 95% theo chỉ số màu trung bình có sẵn.
- Đặt `QA_BUILD_DIR` tới thư mục dist đã lưu để tái hiện bản trước. Khi điều tra hồi quy, đo cả hai bản với cùng Chromium, fixture, font và kích thước. Giữ riêng so sánh với mẫu thiết kế lịch sử.

## Công cụ có thể ghi dữ liệu

Hai CLI Python trong `scripts/migrations/` dùng package trong `requirements.txt` khi thực thi tương tác. Bản `migrate_image_paths.py` hỗ trợ cả GI. Bản `migrate_image_prefix.py` loại GI và có chính sách đổi tên thư mục trang bị riêng. Tránh dùng thay thế lẫn nhau. Công cụ Node `migrate-minimal.mjs` có cơ chế duyệt kế hoạch riêng, xem [README](../README.md#chuyển-dữ-liệu-có-kiểm-soát). Không chạy công cụ vận hành trên môi trường production để thử nghiệm.
