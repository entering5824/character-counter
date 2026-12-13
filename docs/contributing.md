# Quy ước đóng góp

## Đặt tên và vị trí

- Component React dùng PascalCase, hook dùng `useXxx.js`, mã JavaScript thuần trong frontend dùng camelCase. File test frontend lấy tên module làm tiền tố, ví dụ `adminRoute.test.mjs`. Đặt CSS của component cạnh JSX.
- Node ESM và CLI dùng kebab-case với đuôi `.mjs`. Python dùng snake_case. Unit test dùng `*.test.mjs` cạnh domain. Test liên module đặt theo nhóm trong `tests/`. Playwright Test dùng `*.spec.mjs`.
- Không import UI vào backend hoặc ngược lại. Dùng `shared/` cho định nghĩa thuần thực sự cần ở cả hai phía. Không đặt mã truy cập database hoặc biến bí mật trong thư mục dùng chung.
- Dùng lệnh npm trong tài liệu thay vì phụ thuộc vào vị trí vật lý của các script. Khi đổi một entry, cập nhật cả CLI, test đường dẫn, tài liệu và cấu hình triển khai.

## Conventional Commits

Tên commit và tiêu đề PR theo mẫu `type(scope): mô tả`. Scope có thể bỏ qua. Thêm `!` sau type hoặc scope nếu phá vỡ tương thích. Dùng `BREAKING CHANGE:` ở footer khi cần giải thích cách chuyển đổi. Các type được hỗ trợ gồm `feat`, `fix`, `refactor`, `perf`, `test`, `build`, `ci`, `docs`, `style`, `chore` và `revert`.

```sh
npm run lint:commit -- "refactor(api): tách nhóm route quản trị"
npm run lint:commit -- "test(obs): kiểm tra ảnh theo từng game"
npm run lint:files
npm run check
```

GitHub Actions kiểm tra tiêu đề PR. Lệnh cục bộ kiểm tra dòng tiêu đề được truyền vào, không cài hook hay sửa commit có sẵn. Chạy `git diff --cached --stat` và `npm run lint:files` trước khi commit. Quy tắc ignore không gỡ tệp đã được theo dõi và không xóa bản cũ khỏi lịch sử.

## Dữ liệu

Không commit `.env`, khóa cá nhân, backup, kế hoạch migration chứa dữ liệu, bản build hoặc ảnh chụp QA. Dùng thư mục riêng ngoài repo khi xuất dữ liệu. Tách riêng quyền đọc, thao tác ghi và phê duyệt migration. Xem [quy trình kiểm thử](testing.md) trước khi chạy công cụ tích hợp.
