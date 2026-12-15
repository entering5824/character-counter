<div align="center">

<img src="docs/assets/banner.svg" alt="Character Counter — Gacha tracker and OBS overlays" width="100%" />

# Character Counter

**Bộ đếm gacha và OBS Overlay dành cho streamer**

Theo dõi kết quả. Cập nhật bộ đếm. Chia sẻ khoảnh khắc gacha trực tiếp.

[![Live App](https://img.shields.io/badge/Live_App-Open-187B67?style=for-the-badge)](https://gacha-entering5824.onrender.com/)
[![Video Demo](https://img.shields.io/badge/Video_Demo-YouTube-C4302B?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/jO1WVv4kI30)

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Database-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![OBS](https://img.shields.io/badge/OBS-Browser_Source-302E31?logo=obsstudio&logoColor=white)](https://obsproject.com/)
[![License](https://img.shields.io/badge/License-MIT-blue)](LICENSE)

[English](README.md) · **Tiếng Việt** · [Tài liệu](docs/installation.md)

</div>

## Giới thiệu

Character Counter là ứng dụng web miễn phí, độc lập dành cho người chơi và streamer gacha. Thay vì ghi kết quả bằng Notepad hoặc bộ đếm rời rạc, bạn có thể cập nhật số lượng nhân vật và trang bị tại một Dashboard và hiển thị chúng trên livestream thông qua OBS Browser Source.

## Giao diện sản phẩm

### Dashboard

[![Character Counter Dashboard](docs/assets/dashboard.webp)](docs/assets/dashboard.webp)

Bộ đếm nhân vật, trang bị và tổng kết kết quả gacha trong cùng một giao diện.

### OBS overlays

<table>
<tr>
<td width="50%"><strong>Genshin Impact</strong><br/><a href="docs/assets/overlays/gi.webp"><img src="docs/assets/overlays/gi.webp" alt="Genshin Impact OBS overlay" width="100%" /></a></td>
<td width="50%"><strong>Honkai: Star Rail</strong><br/><a href="docs/assets/overlays/hsr.webp"><img src="docs/assets/overlays/hsr.webp" alt="Honkai Star Rail OBS overlay" width="100%" /></a></td>
</tr>
<tr>
<td><strong>Zenless Zone Zero</strong><br/><a href="docs/assets/overlays/zzz.webp"><img src="docs/assets/overlays/zzz.webp" alt="Zenless Zone Zero OBS overlay" width="100%" /></a></td>
<td><strong>Wuthering Waves</strong><br/><a href="docs/assets/overlays/ww.webp"><img src="docs/assets/overlays/ww.webp" alt="Wuthering Waves OBS overlay" width="100%" /></a></td>
</tr>
</table>

Nhấn vào ảnh để xem kích thước đầy đủ. Ảnh chụp minh họa giao diện; danh mục nhân vật có thể thay đổi. [Xem video demo](https://youtu.be/jO1WVv4kI30).

## Trò chơi hỗ trợ

| Trò chơi | Mã | Trang bị |
| --- | :---: | --- |
| Genshin Impact | `gi` | Weapon |
| Honkai: Star Rail | `hsr` | Light Cone |
| Zenless Zone Zero | `zzz` | W-Engine |
| Wuthering Waves | `ww` | Weapon |

## Tính năng chính

- **Dashboard gacha:** theo dõi nhân vật giới hạn, nhân vật thường, trang bị, thắng/thua, tỷ lệ thắng và kết quả nổ đôi/nổ ba.
- **OBS Overlay trực tiếp:** giao diện riêng từng game, đồng bộ với bộ đếm; sao chép URL Browser Source từ ứng dụng.
- **Theo dõi theo tài khoản:** lưu bộ đếm theo tài khoản và trò chơi, hỗ trợ hồ sơ công khai.
- **Quản trị:** quản lý nhân vật, trang bị, roster, hình ảnh, tài khoản và phân quyền.
- **Dashboard song ngữ:** tiếng Việt và tiếng Anh, sử dụng chung đường dẫn overlay.

## Sử dụng với OBS

1. Mở [ứng dụng](https://gacha-entering5824.onrender.com/), đăng nhập và chọn trò chơi.
2. Thiết lập bộ đếm và sao chép URL overlay từ Dashboard.
3. Thêm nguồn **Browser** trong OBS Studio rồi dán URL.
4. Điều chỉnh kích thước phù hợp với bố cục livestream.
5. Cập nhật Dashboard khi gacha để overlay hiển thị kết quả.

Overlay sử dụng nhãn thống kê tiếng Anh chung, độc lập với ngôn ngữ Dashboard. URL cũ `/en/obs/:game` được chuyển hướng và giữ query parameters. Sử dụng URL do chính tài khoản của bạn tạo, tránh công khai URL gắn với tài khoản.

## Cài đặt nhanh

Nếu chỉ cần sử dụng để livestream, mở [website trực tuyến](https://gacha-entering5824.onrender.com/).

Để self-host, chuẩn bị Node.js 22.12+ (CI dùng Node 22), npm, Git và MongoDB.

```bash
git clone https://github.com/entering5824/character-counter.git
cd character-counter
npm ci
```

Đọc [hướng dẫn cài đặt](docs/installation.md) để cấu hình môi trường, collection và tài khoản trước khi chạy.

```bash
npm run dev
```

Frontend: `http://localhost:5173` · API: `http://localhost:8787`.

## Công nghệ

| Layer | Công nghệ |
| --- | --- |
| Frontend | React 19, Vite, React Router |
| UI & Motion | Tailwind CSS, Motion |
| Backend | Node.js, Express 5, Zod |
| Database | MongoDB, native Node.js driver |
| Image storage | Supabase Storage (tùy chọn) |
| QA | ESLint, TypeScript checkJs, Playwright |
| Deployment | Render / Node.js hosting |

## Tài liệu

| Tài liệu | Nội dung |
| --- | --- |
| [Installation & deployment](docs/installation.md) | Cài đặt, môi trường, MongoDB, production |
| [Architecture](docs/architecture.md) | Cấu trúc và thành phần hệ thống |
| [Testing](docs/testing.md) | Lệnh kiểm thử và CI |
| [Contributing](CONTRIBUTING.md) | Quy trình đóng góp |
| [Security](SECURITY.md) | Báo cáo lỗ hổng và bảo vệ secret |
| [Changelog](CHANGELOG.md) | Các thay đổi được ghi nhận |

## Giấy phép

Mã nguồn phát hành theo [MIT License](LICENSE), bản quyền HxR_Entering. Character Counter là dự án cộng đồng độc lập, không liên kết với nhà phát hành các trò chơi được hỗ trợ. Tên, hình ảnh và tài nguyên trò chơi thuộc chủ sở hữu tương ứng; giấy phép mã nguồn không cấp quyền đối với tài nguyên trò chơi bên thứ ba.

---

<div align="center">

**Developed by [Entering](https://github.com/entering5824)**

Built for the gacha community.

</div>
