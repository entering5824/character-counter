# OBS Studio và Overlay V2

## Dùng khi chuẩn bị livestream

1. Mở **OBS Overlay** trên Dashboard. Chọn **Đầy đủ** để ghép đội hình với thống kê, **Tối giản** cho góc màn hình hoặc **Mô-đun độc lập** để đặt từng nguồn riêng.
2. Chọn mật độ và kiểm tra chế độ toàn cảnh. Phóng to preview chỉ thay đổi cách xem. Thanh Kích thước thay đổi nguồn xuất ra.
3. Nếu cần vị trí ổn định, bật giữ chỗ thẻ ẩn, dành chỗ bộ đếm và đặt số ô dự phòng theo đội hình lớn nhất dự kiến. Ghim nhân vật trong Tối giản. Kiểm tra lại khi số lượng vượt dự phòng.
4. Vào Giả lập, thử số lớn và các sự kiện. Trở về Trực tiếp để kiểm tra nguồn thật. URL không mang điểm giả lập.
5. Sao chép URL và nhập kích thước hiển thị trong Browser Source. Sau khi đổi cấu hình, cập nhật URL và kích thước trong OBS. Có thể nhập URL V2 cùng game trên máy khác để lấy cấu hình cho tài khoản hiện tại.
6. Trong Ngôn ngữ & nguồn, chọn ẩn thông báo kỹ thuật khi phát sóng và bật cảnh báo dữ liệu trễ nếu cần. Cảnh báo trên Dashboard phản ánh đồng bộ của Dashboard, không xác nhận OBS đã nhận ảnh.

## Đối chiếu 88 mục

Mã số theo thứ tự audit trong cuộc trò chuyện. Bảng ghi cách triển khai, không phải 88 ca kiểm thử độc lập.

| OBS | Thay đổi | Nơi kiểm tra |
|---|---|---|
| 01–05 | Bố cục gọn, nhóm mở rộng, gợi ý chọn preset theo vị trí, hướng dẫn Browser Source và module | ObsChoice, StudioFooter |
| 06–10 | Đối chiếu dữ liệu thật, giữ lựa chọn bị thiếu để chọn lại, khóa sao chép, nhắc đổi URL, phản hồi cạnh nút, ẩn URL | studioState, StudioFooter |
| 11–12 | Dành chỗ bộ đếm, tự xếp cột, số ô dự phòng cho đội hình | OverlayPlan |
| 13–15 | Ghim nhân vật, nền theo khung SVG, cảnh báo đồng bộ và lựa chọn báo trễ trên sóng | StudioOverlay, DashboardScreen |
| 16–20 | Ngắt hàng/cột tự động, thanh thống kê dùng chung, mật độ, giữ vị trí thẻ ẩn | OverlayPlan, StatStrip |
| 21–25 | Số đo giả lập riêng, kiểm tra nguồn thật, chung logic hiệu ứng, xóa mô phỏng khi chuyển mẫu, chọn đích theo bộ lọc | ObsChoice, simulate, outcome |
| 26–30 | Lịch sử có hoàn tác, canvas 720p/1080p/dọc, tỷ lệ vừa khung, khóa Effects vô hiệu, zoom riêng | StudioView |
| 31–35 | Danh sách dạng chữ, cuộn tới mẫu chọn, nhớ hai nhóm, ẩn điều khiển theo nội dung | ObsChoice, StudioSettings, ObsChoice.css |
| 36–40 | Loại SVG khỏi Tab, điều hướng mũi tên, 3/2/1 cột, preview bám trên điện thoại, hoàn tác cấu hình, nhập số | Range, Preview, ObsChoice.css |
| 41–45 | Tỷ lệ sát biên, X3 tùy chỉnh có dấu sao, nhãn X2/X3, riêng tùy chọn ẩn huy hiệu 0, rút tên giữ đầu và cuối | winPercent, CounterFields, shortName |
| 46–50 | Khóa phím điểm, ghim panel bên phải, đồng bộ storage, lưu nhiều bản sao có tên | DashboardScreen, SavedScenes, studioProfiles |
| 51–57 | X2 độc lập, bảo toàn số thẻ, thử đủ các bộ đếm, bắt đầu từ 0, lịch sử, vũ khí, ngưỡng 69/70/71/99% | studioSimulation, StudioView |
| 58–60 | Phân biệt lỗi lưu với clipboard, tùy chọn ẩn thông báo khởi động trên sóng | StudioFooter, StudioSource |
| 61–65 | Thay thumbnail mẫu bằng trạng thái lưu/chọn, cỡ chữ riêng, nhãn hướng, nhập cấu hình bằng URL, so sánh thay đổi vừa thực hiện | StudioSettings, StudioView |
| 66–71 | Lớp co giãn huy hiệu riêng, cân hai phía, ô lưới đồng kích thước, tên vũ khí, lọc trùng ID, tùy chọn hiện số 0 | StudioOverlay, các thẻ SVG bốn game |
| 72–76 | Hiệu ứng thẻ mới, loại sự kiện có giảm điểm, hỗ trợ X3/BLAS/custom, ghi tổng thay đổi, phân biệt thắng và thua | StudioOverlay, EventLayer, outcome |
| 77–81 | Bỏ phản hồi clipboard đã lỗi thời, giữ snapshot giả lập, giới hạn 99999, áp dụng ngôn ngữ cho tất cả, kiểm tra bộ lọc đầu vào | ObsChoice, studioSimulation, validStudioQuery |
| 82–84 | Ký hiệu thống nhất, ưu tiên tên theo locale nếu catalog có, dấu chọn và hover riêng | CounterFields, displayName, ObsChoice.css |
| 85–88 | Thử lại catalog khi khởi tạo lỗi, chia sẻ lượt đọc đồng thời, đối soát sau 10 giây, chọn riêng Win/Lose/Rate | useCharacterCatalog, sourceReads, useObsRemoteState, ContentSettings |

## Kiểm thử và giới hạn

- Chạy npm run build trước hai bài Playwright trong tests/e2e/obs-studio.mjs và tests/e2e/obs-universal.mjs. Đặt PLAYWRIGHT_CHANNEL=msedge để dùng Edge. Có thể chỉ định QA_BUILD_DIR trỏ đến thư mục build riêng.
- Bài Studio duyệt 420 tổ hợp, đo chữ ở ba mức huy hiệu, kiểm tra bộ lọc, tâm thống kê, nguồn đồng thời, mất kết nối, phục hồi catalog và hiệu ứng. Bài Universal kiểm tra nhánh cũ, Dashboard, bàn phím và kích thước di động. Các bài này dùng API giả lập.
- Kiểm tra logic thuần trong frontend/src/features/obs/tests/studio.test.mjs. Chạy thêm npm run typecheck, npm run lint và npm run test:architecture.
- Chia sẻ lượt đọc cần Web Locks và BroadcastChannel trong cùng vùng lưu trữ trình duyệt. Mỗi nguồn vẫn giữ đăng ký thông báo riêng. Trình duyệt thiếu khả năng chia sẻ sẽ đọc riêng.
- Hiệu ứng dựa trên chênh lệch giữa hai snapshot. Nếu sửa điểm chỉ theo chiều tăng thì nguồn không thể phân biệt với lượt quay mới. Tên theo ngôn ngữ phụ thuộc catalog. Các tùy chọn mới không được tự chèn vào URL cũ.
- Kiểm thử trên trình duyệt không đo FPS, tải GPU hoặc độ trễ trong OBS native khi phát trực tiếp.
