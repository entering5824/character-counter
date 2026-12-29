# Coding Convention — Quy ước phát triển

[Mục lục](../README.md)

## Tổ chức thay đổi
- Dùng ES modules. Backend dùng .mjs, giao diện React dùng .jsx, tiện ích frontend dùng .js. Giữ phong cách file hiện có, tên component PascalCase, hook bắt đầu bằng use.
- Tách xử lý HTTP trong backend/src/http, quy tắc trong modules và truy vấn MongoDB trong repository. Lấy chủ từ phiên. Không nhận userId do giao diện tự khai cho lệnh ghi điểm.
- Dùng [registry game](../shared/games/ids.js) để chuẩn hóa bí danh. Đặt quy tắc chung vào shared khi cả hai phía cùng sử dụng. Dùng token CSS và chuỗi dịch của tính năng.
- Đặt test đơn vị cạnh module với đuôi .test.mjs. Đặt kiểm thử xuyên tính năng vào tests. Fixture phải dùng tài khoản giả và dữ liệu có thể tạo lại.

## Ví dụ khi thêm loại bộ đếm
Trước tiên định nghĩa khóa, giới hạn và cách reset. Viết test cho giá trị biên và gửi lặp. Cập nhật dịch vụ, read model, hàng đợi client, Dashboard và OBS. Kiểm tra snapshot cũ khi thiếu trường mới. Cập nhật [quy tắc](business-rules.md), [API](api.md) và [nhật ký](../CHANGELOG.md).

## Trước khi gửi thay đổi
Chạy npm run lint:files và npm test. Nếu sửa OBS, chạy thêm npm run quality:deps và npm run quality:css. Xem diff của ảnh snapshot. Dùng tiêu đề như fix(api): preserve counter revision theo [bộ kiểm tra commit](../scripts/dev/check-commit.mjs). Mô tả ảnh hưởng dữ liệu, cách thử và điều kiện quay lui trong PR.
