# Character Counter

Ứng dụng đếm pull và OBS overlay cho bốn game:

Tài liệu thiết lập dữ liệu ảnh, mapping và MongoDB: [`docs/DATA_SETUP.md`](docs/DATA_SETUP.md).

Contract chi tiết của collection equipment mapping: [`docs/CHARACTER_EQUIPMENT_LINKS.md`](docs/CHARACTER_EQUIPMENT_LINKS.md).

- Zenless Zone Zero (`zzz`)
- Genshin Impact (`gi`)
- Honkai: Star Rail (`hsr`)
- Wuthering Waves (`ww`)

Dữ liệu được tách theo `{ owner, poolId, game }` trong MongoDB. localStorage cũng được namespace theo game để không trộn selected characters hoặc scores giữa các game.

## Chạy local

Yêu cầu Node.js và các biến môi trường MongoDB phù hợp trong `.env`.

```bash
npm install
npm run dev
```

Kiểm tra trước khi deploy:

```bash
npm run test:game-scope
npm run test:score-utils
npm run lint
npm run build
```

Production:

```bash
npm run build
npm start
```

## Route

| Route | Mô tả |
|---|---|
| `/` | Dashboard và GameSwitcher. |
| `/setting/:game` | Chọn nhân vật cho game; yêu cầu quyền admin. |
| `/obs/:game` | Browser source OBS cố định theo game trong URL. |
| `/character/:game/:name` | Chi tiết và counter nhân vật; yêu cầu quyền admin. |
| `/login`, `/register` | Xác thực người dùng. |
| `/showcase` | Trang public hiển thị số liệu sử dụng tổng hợp ẩn danh. |

`/setting`, `/obs` và `/character/:name` được giữ làm route tương thích và chuyển về ZZZ. `game` hợp lệ là `zzz`, `gi`, `hsr`, hoặc `ww`; giá trị khác được chuyển về `zzz`.

Ví dụ URL OBS:

```text
/obs/zzz
/obs/gi
/obs/hsr
/obs/ww
```

## Asset đa game

Ảnh game được lấy từ repository [entering5824/VeriAsStat](https://github.com/entering5824/VeriAsStat) và tải qua `raw.githubusercontent.com`; repo này không lưu bản sao ảnh trong `public/`. Sau khi nguồn ảnh thay đổi, chạy:

```bash
npm run generate:assets
npm run generate:links
```

`generate:assets` đọc GitHub tree và cập nhật manifest. `generate:links` kiểm tra file import MongoDB `character_equipment_links.json`. Hiện nguồn có character ZZZ/GI/HSR, W-Engine ZZZ và weapon GI; chưa có asset WW và Light Cone HSR.

## MongoDB migration

Trước lần deploy đầu tiên có scope đa game:

1. Backup database và tạm dừng ghi.
2. Chạy thủ công:

```bash
node scripts/migrate-add-game-field.mjs
```

Script gán `game: "zzz"` cho document cũ thiếu game và copy mapping legacy `wEngine` sang `equipment`. Script không được gọi tự động trong build hoặc startup.

## OBS query options

Hướng dẫn thiết lập Browser Source, preset kích thước cho bốn layout mode và checklist trước khi stream: [`docs/OBS_PRESETS.md`](docs/OBS_PRESETS.md).

Overlay tiếp tục hỗ trợ các query hiện có như `scale`, `gap`, `compact`, `stats`, `engines` và `animate`. Ví dụ:

```text
/obs/zzz?scale=1&stats=1&engines=1
```

## Công nghệ

- React 19
- React Router 7
- Vite 7
- Express 5
- MongoDB

## Showcase / Proof of usage

Trang public [`/showcase`](/showcase) trình bày các chỉ số sử dụng tổng hợp để chụp màn hình hoặc chia sẻ trong CV, portfolio và LinkedIn. Trang không yêu cầu đăng nhập và không hiển thị username, owner, tên kênh hoặc poolId; toàn bộ dữ liệu đều là số tổng hợp ẩn danh từ `/api/public/stats`.

## Known limitations

- Chưa có asset và danh sách permanent cho GI/HSR/WW.
- API vẫn trả thêm key legacy `characterWEngines` để tương thích client cũ; client mới dùng `characterEquipment`.
- MongoDB link documents cũ có thể còn field `wEngine` sau migration để hỗ trợ rollback; runtime ưu tiên `equipment`.
- Một số class CSS OBS vẫn mang tên nội bộ `wengine-*` để tránh visual regression; đây không còn là domain model hoặc key dữ liệu.
- Credential admin và password user hiện còn là plain text trong backend; cần một security migration riêng.
- `npm audit` hiện báo 13 dependency advisories (2 low, 4 moderate, 5 high, 2 critical); cần review và nâng dependency trong một thay đổi riêng để tránh tự động áp dụng breaking upgrade.
