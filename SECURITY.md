# Security Documentation — Bảo mật và dữ liệu cá nhân

[Mục lục](README.md)

## Phạm vi tin cậy
|Tài sản|Biện pháp|Cách xác minh trên staging|
|---|---|---|
|Phiên web|Cookie HttpOnly, SameSite Strict, Secure ngoài localhost. Trình duyệt giữ tham chiếu phiên|Kiểm tra thuộc tính cookie và đăng xuất rồi gọi lại session|
|Tài khoản|Máy chủ kiểm tra active, sessionVersion và sessionEpoch. Đổi mật khẩu và mã khôi phục dùng luồng riêng|Kiểm tra mã dùng một lần và phiên cũ sau đổi mật khẩu|
|Điểm cá nhân|Lệnh ghi cần phiên, quản trị cần quyền riêng|Thực hiện T06 và T08 trong [kế hoạch thử](docs/testing.md)|
|Thông tin công khai|Tên, nhãn và số có thể xuất hiện trên hồ sơ và OBS|Dùng biệt danh, kiểm tra phản hồi không chứa mật khẩu, mã hoặc cookie phiên riêng tư|

## Cấu hình
Tạo SESSION_SECRET riêng từng môi trường, tối thiểu 32 ký tự ngẫu nhiên. Giữ MONGODB_URI, SUPABASE_SECRET_KEY và TURNSTILE_SECRET_KEY phía server. Không đưa bí mật vào VITE_*, log, ảnh chụp hoặc issue. Giữ ALLOW_LEGACY_PASSWORDS=0. Cấu hình TRUST_PROXY đúng số proxy tin cậy. Kiểm tra đăng nhập trên mạng dùng chung, hạn mức và xác minh trước khi bật đăng ký.

[Phiên trình duyệt](backend/src/http/browser-session.mjs) dùng tham chiếu theo tab hoặc lưu lâu hơn khi chọn ghi nhớ. [Chính sách hiển thị](shared/policies.js) mô tả dữ liệu, bên xử lý và yêu cầu xóa. Bản sao lưu và log có thể còn đến hết thời hạn lưu.

### Kiểm tra phiên khi triển khai

- Đăng nhập bằng trình duyệt chính gửi `X-Session-Mode: browser` hoặc `remember`. Cookie HttpOnly chứa thông tin phiên đã ký. Web Storage giữ mã tham chiếu ngẫu nhiên và thông tin hiển thị. Máy chủ yêu cầu cả cookie và mã tham chiếu tương ứng trong Authorization. Các yêu cầu OBS công khai không tự nhận quyền của dashboard.
- Chế độ ghi nhớ đặt thời hạn cookie bằng `SESSION_TTL_SECONDS`. Phiên đăng nhập theo tab dùng sessionStorage và cookie phiên. Giới hạn hiện tại là tám cookie phiên trên một trình duyệt cho cùng host. Khi đăng nhập thêm, máy chủ yêu cầu xóa cookie đầu danh sách nhận được để giới hạn kích thước header. Tab tương ứng có thể cần đăng nhập lại.
- Đăng xuất thu hồi các phiên của cùng tài khoản. Sau khi đổi mật khẩu hoặc xóa tài khoản thành công, cookie của phiên hiện tại cũng được xóa. Không đưa giá trị cookie hoặc Authorization vào log.
- Client API cũ không gửi header chọn chế độ vẫn nhận Bearer token theo giao thức cũ. Phiên đã có trước triển khai không tự chuyển đổi. Đăng xuất rồi đăng nhập lại bằng giao diện mới để dùng cookie. Khi rollback về máy chủ cũ, cần đăng nhập lại.
- Trên staging, kiểm tra bằng hai tài khoản thử ở hai tab và chạy [kiểm thử trình duyệt](tests/e2e/browser-session.spec.mjs). HTTPS ngoài máy local cần cookie có tiền tố `__Host-`, thuộc tính Secure, Path=/ và không có Domain.

## Báo cáo riêng và ứng phó
Dùng kênh báo cáo riêng của GitHub nếu bật hoặc liên hệ riêng người duy trì. Kèm commit, thời điểm UTC, tác động và bằng chứng đã che dữ liệu. Khi lộ khóa, thu hồi và thay khóa tại nhà cung cấp, cập nhật môi trường, khởi động lại, kiểm tra phiên và rà soát log liên quan. Ghi nhận phạm vi ảnh hưởng trước khi mở lại tính năng.
