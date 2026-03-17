# Character Counter

Ứng dụng đếm điểm cho stream: Win / Lose / Nổ Đôi / Nổ Ba và các nhân vật (icon trong `public/icon/`). Dữ liệu lưu trong localStorage.

## Chạy

```bash
npm install
npm run dev
```

Build production:

```bash
npm run build
npm run preview
```

## Trang

| Trang | Mô tả |
|-------|--------|
| **/** | Trang chủ: Win, danh sách nhân vật đã chọn, Lose, Nổ Đôi, Nổ Ba. Mỗi mục có số (INT) và nút **+** / **-** để tăng/giảm. |
| **/setting** | Chọn nhân vật hiển thị: grid icon + tên, multi-select, bấm **Lưu** để áp dụng. Mặc định chọn: Grace, Koleda, Lycaon, Nekomata, Rina, Soldier 11. |
| **/obs** | Chỉ hiển thị số liệu hiện tại (read-only), dùng cho OBS overlay. |

## Win / Lose / Nổ Đôi / Nổ Ba

Bốn mục cố định (chỉ text), không cấu hình trong Setting, luôn có trong hệ thống.

## Icon nhân vật

- Ảnh đặt trong **`public/icon/`**.
- Tên nhân vật = tên file (bỏ đuôi), ví dụ: `Grace.webp` → **Grace**.
- Danh sách nhân vật trong Setting lấy từ các file trong thư mục này (trong code có danh sách `ICON_FILES`; thêm file mới thì cập nhật mảng này trong `src/App.jsx`).

## Công nghệ

- React 19, React Router, Vite.
