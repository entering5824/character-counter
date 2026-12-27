# Character Counter — OBS Studio V2

## Phạm vi và mốc triển khai

Checkout mới từ GitHub tại `432ee65c2169158dcbdb0db691715340ec7a5ca7`. Thư mục làm việc cũ đã vắng mặt khi bắt đầu. Bản này không bao gồm nội dung chưa push của checkout trước. Chưa push, deploy hoặc ghi dữ liệu production. Không thêm dependency hay migration.

## Audit

- Route chính là `/obs/:game`. Đường dẫn `/en/obs` tiếp tục chuyển hướng qua bộ định tuyến cũ. Ba ID `compact`, `compact-limited`, `compact-columns` và các tham số `owner`, `stats`, `engines`, `animate`, `preview` vẫn đi qua nhánh cũ khi thiếu `v=2`. Audit dựa trên code và test. Không thu thập URL cá nhân hoặc log streamer.
- Trước V2, menu và hộp chọn lần đầu cùng tạo URL nhưng có các lựa chọn khác nhau. Màn hình mới có một nút OBS Overlay mở trình cấu hình web ngay trong dashboard. Trình duyệt không khởi chạy ứng dụng OBS trên máy.
- Dữ liệu đi từ catalog và state hiện có đến các nhóm nhân vật, hàm chọn trang bị và bộ dựng SVG. Tách logic ảnh dự phòng WW và phân giải trang bị vào `core/studioCatalog.js`. Tránh tạo 36 bản dựng riêng. Giữ CompactOverlay cho URL cũ và tái sử dụng Pair, Paint, StatStrip, badge, font, High Luck cùng hiệu ứng tăng số. Các Pair có chế độ chỉ vẽ vũ khí để tránh tải chân dung không cần thiết.
- Tên dài được rút gọn theo vùng chữ và có tiêu đề SVG. Tỷ lệ hình giữ bằng viewBox. Dạng ngang với đội hình rất đông có thể khiến chữ nhỏ khi ép vào nguồn hẹp. Nên chọn dạng lưới hoặc giảm số nhóm trong tình huống này.

## Cách dùng

1. Trong dashboard, nhấn **OBS Overlay**, chọn mẫu hoặc module, nhấn **Sao chép URL**. Dán vào Browser Source và đặt kích thước theo số hiển thị. Nút mở riêng dùng dữ liệu thật.
2. Mỗi nguồn chỉ chọn một bố cục hoặc một module. Thêm nhiều Browser Source để ghép scene. Chọn một mục cụ thể trong danh sách nếu cần. Trong suốt là mặc định. Bốn nền xem thử chỉ thay đổi Studio. Thanh độ đậm nền điều khiển nền xuất ra.
3. Giả lập thay đổi bản sao trong bộ nhớ. Chọn **Trực tiếp** để bỏ mô phỏng. Các thao tác thử không có trong URL, không gọi API ghi. Kích thước khuyến nghị căn cứ trên đội hình thật tại thời điểm mở.
4. Hồ sơ từng mẫu và module lưu riêng theo tài khoản và game ở localStorage với tiền tố `obs-studio:2:`. Nút mặc định đặt lại mục hiện hành và nền preview. Sao chép thủ công bằng ô URL khi clipboard bị chặn.

## Thiết kế và tương thích

- `core/studio.js` khai báo ID, phạm vi, cờ hiển thị, chuẩn hóa và tạo URL. `core/studioText.js` dùng mã ngôn ngữ vi, en, id, th, zh, ja, ko. Ngôn ngữ nhãn thống kê có thể khác giao diện. Tên riêng lấy từ catalog và nhãn bộ đếm do người dùng đặt được giữ nguyên.
- `layouts/StudioOverlay.jsx` tính kích thước từng khối và ghép hàng, cột hoặc lưới. Chín mẫu gồm Đầy đủ, Chỉ giới hạn, Hai cột, Thanh dọc, Thanh ngang, Lưới gọn, Thống kê ở giữa, Tối giản và Tách nhóm. Mẫu tối giản giữ một thẻ và thống kê.
- Sáu module gồm thống kê, giới hạn, trấn, thường, bộ đếm và hiệu ứng. Mỗi module có ID riêng. Bộ đếm riêng dùng ID ổn định khi đổi nhãn. Hiệu ứng có thể trống khi chưa có biến động và chưa đạt High Luck. Để tránh nhiều lớp hiệu ứng giống nhau chỉ thêm một nguồn hiệu ứng mỗi scene.
- URL mới chỉ mang owner và các trường cấu hình cho phép. Không đưa token, điểm hay lịch sử vào URL. Owner vẫn hiển thị như cơ chế cũ. V2 từ chối owner trống, trùng, quá 80 ký tự, ký tự điều khiển hoặc chuỗi truy vấn quá 2.048 ký tự. API đọc state dùng x-view OBS và owner qua luồng ẩn danh sẵn có. Server kiểm tra tài khoản hoạt động. Không thay đổi quyền ghi hoặc schema.
- Tách phần hiển thị khỏi đồng bộ. Thumbnail lấy dữ liệu trong dashboard. Mỗi Browser Source độc lập dùng SSE chung theo process phía server và một kết nối phía client. Đối chiếu sau 60 giây khi stream ổn định. Khi SSE gián đoạn, polling cơ bản 2,5 giây và thử kết nối lại sau 30 giây. Sáu nguồn tương ứng khoảng 6 lần đọc state/phút khi yên và khoảng 2,4 lần/giây khi fallback thành công, chưa gồm khởi tạo, thay đổi và catalog. Chỉ số này là ước tính theo code.
- Tái sử dụng cache ảnh hiện có. Memo hóa thumbnail và cặp thẻ. SVG con vẫn có thể tính lại khi thay đổi cấu hình. Hiệu ứng dùng chênh lệch snapshot, bỏ qua lần đầu, bản trùng và thời điểm dữ liệu phục hồi. Nhiều thao tác giữa hai lần đọc có thể được gộp vào một hiệu ứng.
- Loại bỏ props không được DemoOverlay sử dụng trên LandingPage để sửa lỗi typecheck sẵn có.

## Kiểm thử thực tế

| Hạng mục | Kết quả |
| --- | --- |
| Build production, typecheck, ESLint, Stylelint OBS | Đạt |
| Node test frontend, backend, integration, contracts và architecture | 156 đạt, 0 lỗi |
| Chromium với API fixture, 9 mẫu × 4 game × 7 ngôn ngữ | 252/252 |
| Chromium với API fixture, 6 module × 4 game × 7 ngôn ngữ | 168/168 |
| Lọc riêng một nhân vật, một trang bị và một custom counter trên mỗi game | 12/12 |
| Đồng thời 6 module GI cùng owner | 6 lần đọc state cho một thay đổi trong bài thử |
| Cập nhật, gửi lại cùng trạng thái, phản hồi lỗi, khôi phục, tải lại | Điểm thay đổi, hiệu ứng phát một lần và không phát lại |
| URL có owner trùng, item không tồn tại | Từ chối hoặc để trống nguồn |
| Regression obs-universal | Đạt với bốn game, High Luck, URL cũ, khôi phục phiên, dashboard, clipboard, lưu lựa chọn, X2 và kiểm tra chiều rộng 390/1280 px |

Dùng Playwright Chromium headless cài sẵn vì không có plugin Browser chuyên dụng. Chạy `npm run build`, `node tests/e2e/obs-studio.mjs` và `node tests/e2e/obs-universal.mjs`. Ma trận dùng bảy nhân vật giới hạn, một nhân vật thường, tên dài, thiếu ảnh, số 99999, X2 và custom. Các viewport lần lượt 1920×1080, 480×900, 900×350 và 360×640 theo game. Kiểm tra SVG xuất hiện, không có NaN và khung ngoài nằm trong viewport. Chuyển cấu hình trên cùng trang cho từng game. Kiểm tra round-trip URL riêng bằng Node. Kiểm thử đồng bộ dùng EventSource và API giả lập trong test. Không có fixture ghi vào production.

## Giới hạn nghiệm thu

- Ma trận không kiểm tra từng pixel, độ chồng chữ và chất lượng bản dịch bằng người bản ngữ. Chưa kiểm tra mọi tổ hợp slider hoặc mọi thao tác giả lập bằng tay. Đã xem ảnh dashboard WW trên Chromium.
- Chưa chạy OBS Studio native, đo FPS 1080p60, tải Render Free thật, kiểm thử nhiều giờ hay xác minh cache artwork trong CEF. Cần kiểm tra các nguồn trên scene thật trước khi đổi scene đang phát. Nền mẫu là ảnh có sẵn của bốn game.
- Đo tải chỉ ở mức số lần đọc. Mỗi context OBS vẫn tải state độc lập. Không bảo đảm đồng bộ chính xác từng khung hình giữa các nguồn. Phát hiện trùng theo snapshot trong từng nguồn, không có nhật ký sự kiện riêng hoặc khóa chống trùng toàn scene.

## Rollback

- Trước khi chuyển đổi, giữ scene và URL cũ. Khi cần quay lại nhanh, chọn nguồn cũ. Có thể tạo URL `/obs/gi?owner=TEN&layout=compact&stats=1&engines=1` với game và owner đã mã hóa tương ứng. Thay layout bằng compact-limited hoặc compact-columns nếu cần.
- Nếu đã phát hành, triển khai lại artifact tốt trước V2 hoặc build lại đúng SHA ở đầu báo cáo trong checkout sạch, giữ nguyên biến môi trường. Kiểm tra lại /ready, đăng nhập và URL cũ. Không reset worktree chứa thay đổi khác.
- Không cần rollback database. Phiên bản cũ bỏ qua khóa localStorage V2. Nguồn độc lập V2 cần đổi lại URL cũ trước khi hạ phiên bản để tránh hiện toàn bố cục.

