# Báo cáo kiểm tra bản chuyển cấu trúc

Kiểm tra trong môi trường Node.js v22.16.0, npm 10.9.2. Không sử dụng MongoDB/Storage thật.

| Hạng mục | Kết quả |
|---|---|
| Kiểm tra cấu trúc, entry point, import và dependency khai báo | 3/3 đạt |
| Kiểm thử không cần dependency ngoài (auth, indexes, admin appearance, import parser, roster order, pending mutation) | 16/16 đạt |
| Kiểm tra cú pháp Node cho toàn bộ `.mjs` backend/scripts và hai Vite config | Đạt |
| `npm run test:rebuild` | 16 đạt, 11 lỗi nạp module do dependency chưa cài |
| `npm run test:backend` | 9 đạt, 6 lỗi nạp module do dependency chưa cài |
| `npm run build`, `npm run lint` | Chưa thực thi được (thiếu Vite/ESLint) |
| Build preview, E2E, tích hợp MongoDB và Supabase | Chưa xác minh |

`npm ci --offline` thất bại vì cache thiếu tarball (zod-validation-error). Thử cài online với timeout ngắn cũng không hoàn tất. Không đưa `node_modules` chưa hoàn chỉnh vào ZIP. Đây không phải xác nhận build production thành công.

## Xác minh trên máy có kết nối npm

```bash
npm ci
npm run test:architecture
npm run test:rebuild
npm run test:backend
npm run lint
npm run build
npm run build:rebuild-web
```

Sau đó cấu hình `.env` với database staging và chạy `npm run dev` để thử đăng nhập, dashboard, OBS, admin, Showcase, roster, upload ảnh và quyền tài khoản. Không dùng database production cho kiểm thử ghi dữ liệu.
