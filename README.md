# Character Counter

Bộ đếm gacha cho người chơi và streamer. Ghi kết quả thủ công trên Dashboard và hiển thị trong OBS cho Genshin Impact, Honkai: Star Rail, Zenless Zone Zero và Wuthering Waves.

[Ứng dụng](https://gacha-entering5824.onrender.com/) · [Hướng dẫn người dùng](docs/user-guide.md) · [Video demo](https://youtu.be/jO1WVv4kI30) · [Giấy phép](LICENSE)

![Dashboard](docs/assets/dashboard.webp)

## Chạy tại máy

Dùng Node 22.20.0 và MongoDB replica set riêng. Làm theo [hướng dẫn thiết lập](docs/deployment.md) để chuẩn bị .env, ba collection bắt buộc và tài khoản thử trước khi chạy npm run dev. Vite mở ở cổng 5173, Express ở 8787. Kiểm tra /ready trên cổng API.

Chạy npm test để kiểm tra mã và build. npm start phục vụ bản đã build. Hệ thống dùng React, Vite, Express, MongoDB và Supabase Storage cho kho ảnh tùy cấu hình.

## Tra cứu tài liệu

Bộ tài liệu mô tả mã nguồn trong workspace, gồm cả thay đổi chưa phát hành. Các ưu tiên và tiêu chí nghiệm thu là đề xuất để đánh giá sản phẩm.

### Sản phẩm và nghiệp vụ

- [BRD — Yêu cầu nghiệp vụ](docs/brd.md)
- [PRD — Yêu cầu sản phẩm](docs/prd.md)
- [SRS — Đặc tả yêu cầu phần mềm](docs/srs.md)
- [Business Rules — Quy tắc nghiệp vụ](docs/business-rules.md)
- [User Flow — Luồng người dùng](docs/user-flow.md)
- [User Stories & Acceptance Criteria — Câu chuyện và tiêu chí nghiệm thu](docs/user-stories.md)

### Thiết kế giao diện

- [UI/UX Design — Thiết kế trải nghiệm](docs/ui-ux.md)
- [Design System — Hệ thống thiết kế](docs/design-system.md)

### Kỹ thuật và bảo mật

- [System Architecture — Kiến trúc hệ thống](docs/architecture.md)
- [Database Design — ERD MongoDB](docs/database.md)
- [API Specification — Giao thức HTTP](docs/api.md)
- [Coding Convention — Quy ước phát triển](docs/coding-convention.md)
- [Security Documentation — Bảo mật và dữ liệu cá nhân](SECURITY.md)

### Kiểm thử, vận hành và sử dụng

- [Test Plan & Test Cases — Kế hoạch và ca kiểm thử](docs/testing.md)
- [Deployment Guide — Cài đặt và triển khai](docs/deployment.md)
- [Operation & Maintenance — Vận hành và bảo trì](docs/operations.md)
- [User Guide — Hướng dẫn người dùng](docs/user-guide.md)
- [CHANGELOG — Lịch sử thay đổi](CHANGELOG.md)
