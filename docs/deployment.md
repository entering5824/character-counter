# Deployment Guide — Cài đặt và triển khai

[Mục lục](../README.md)

## Môi trường phát triển
Dùng Node 22.20.0, npm, mongosh và MongoDB hỗ trợ giao dịch cùng change stream. Từ thư mục gốc trong PowerShell, chỉ tạo .env nếu chưa có.

~~~powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
~~~

Dán kết quả vào SESSION_SECRET trong .env. Đặt MONGODB_URI trỏ đến replica set thử, MONGODB_DB=GachaCounter_dev, RUNTIME_INDEX_MODE=ensure và TRUST_PROXY=0 khi chạy trực tiếp. Kiểm tra biến REBUILD_* vì chúng có thể ghi đè đích kết nối. Trong mongosh kết nối đúng cụm thử, tạo bộ sưu tập còn thiếu.

~~~js
const dev = db.getSiblingDB("GachaCounter_dev")
for (const name of ["users", "characters", "scores"]) {
  if (!dev.getCollectionNames().includes(name)) dev.createCollection(name)
}
~~~

Trên DB mới, dùng `npm run user:set -- <username> <password> admin` với thông tin thử riêng. Lệnh cập nhật cả tài khoản đã có và đối số có thể lưu trong lịch sử shell. Chạy npm run dev, mở http://localhost:5173 và kiểm tra http://localhost:8787/ready. Nếu đổi PORT, sửa VITE_DEV_API_TARGET tương ứng. DB trống cần nhập danh mục được phép sử dụng để có nhân vật.

## Render và staging
1. Đối chiếu [render.yaml](../render.yaml) với [.env.example](../.env.example). Tách khóa và DB từng môi trường. Cấu hình SUPABASE_URL, SUPABASE_BUCKET, SUPABASE_SECRET_KEY nếu dùng kho ảnh. Chỉ đặt ASSET_CUTOVER bằng tên bucket khi đã kiểm tra ảnh.
2. Tạo index trên DB mới bằng lần khởi động có kiểm soát ở chế độ ensure. Chuyển sang verify cho dịch vụ Render. Kiểm tra TRUST_PROXY=1 phù hợp hạ tầng. Giữ đăng ký tắt đến khi kiểm tra Turnstile với hostname thực tế.
3. Build bằng `npm ci && node scripts/ops/check-deployment.mjs && npm run build`, khởi động bằng `npm start`. Kiểm tra /ready, /health, /api/characters?game=gi, đăng nhập, tăng và sửa một điểm thử, mở nguồn OBS mới và nguồn đã có.
4. Ghi commit đang chạy, kết quả smoke và địa chỉ bản sao trước khi chuyển lưu lượng.

### Xác minh cấu hình trước khi phát hành

Chạy `node scripts/ops/check-deployment.mjs` trong môi trường đích sau khi cài phụ thuộc. Lệnh kiểm tra cấu hình tĩnh, không kết nối dịch vụ. Nếu có biến REBUILD_* ghi đè đích tích hợp hoặc LOCAL_PREVIEW=1, hãy tách chúng khỏi môi trường Render. Dùng APP_ENV=staging với MONGODB_DB=GachaCounter_staging và SUPABASE_BUCKET=gachaCharacterCounter-staging cho staging.

Đặt VITE_TURNSTILE_SITE_KEY trước khi build và giữ TURNSTILE_SECRET_KEY ở phía máy chủ. TURNSTILE_HOSTNAMES nhận các hostname chữ thường, phân tách bằng dấu phẩy, không kèm giao thức, cổng hoặc đường dẫn. Cần đủ cả ba biến cho thử thách đăng nhập ngay cả khi tạm đóng đăng ký. Khi cả ba đều trống và đăng ký tắt, đăng nhập vượt ngưỡng cần xác minh sẽ trả 503. Đổi site key cần build lại.

Khi REGISTRATION_ENABLED=0, trang chủ cho thử bộ đếm và /register dẫn về đăng nhập. Chỉ chuyển sang 1 khi cấu hình đúng trên staging. Kiểm tra thủ công một lần đăng ký với hostname đích vì kiểm tra tĩnh không xác nhận được khóa của nhà cung cấp.

## Chuyển lịch sử cũ
Dừng luồng ghi cũ, xác minh bản sao, thử trước trên DB cách ly. Ví dụ chỉ áp dụng khi MONGODB_DB đúng bằng GachaCounter_staging.

~~~sh
npm run migrate:pull-events -- --dry-run
npm run migrate:pull-events -- --apply GachaCounter_staging
npm run migrate:pull-events -- --dry-run
~~~

Xác nhận không còn mục chờ và kiểm tra lịch sử mẫu. Nếu chỉ đổi mã tương thích, triển khai lại commit trước. Nếu định dạng đã thay đổi, dừng ghi, [phục hồi](operations.md) dữ liệu cùng phiên bản tương ứng và đối chiếu lượt phát sinh sau bản sao trước khi mở lại.
