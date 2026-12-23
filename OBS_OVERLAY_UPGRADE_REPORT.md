# Nâng cấp OBS Overlay và đối chiếu Visual QA của Skydive

## 1. Kết quả

Đã cập nhật bốn game trên Compact, Compact Limited và Compact Columns. Cả ba dùng chung chế độ nền trong suốt của Browser Source. Full không còn đường render riêng trong bản hiện tại. URL cũ vẫn đi qua bộ đọc tham số hiện có. Không thay đổi API, backend, schema, cách tính điểm, lựa chọn nhân vật, đồng bộ hay ngưỡng High Luck. Không push hoặc deploy.

**Điểm cần kiểm tra độc lập nhất** là chữ phụ và số có nhiều chữ số khi nguồn 1080p chỉ còn 480 × 270. Ở tỷ lệ này, đội hình đông vẫn khó đọc hơn đáng kể so với hai nhân vật. Không tự ẩn thẻ để đạt điểm thị giác.

## 2. Bộ ảnh cho Skydive

[Tải gói 126 ảnh](file:///C:/Users/phamt/.codex/visualizations/2026/12/21/01a2975d-be25-7803-b9f8-748dcdc8bb7a/Skydive-OBS.zip) · [Trước](file:///C:/Users/phamt/.codex/visualizations/2026/12/21/01a2975d-be25-7803-b9f8-748dcdc8bb7a/before-2-71.png) · [Sau](file:///C:/Users/phamt/.codex/visualizations/2026/12/21/01a2975d-be25-7803-b9f8-748dcdc8bb7a/after-2-71.png) · [Sáu nhân vật](file:///C:/Users/phamt/.codex/visualizations/2026/12/21/01a2975d-be25-7803-b9f8-748dcdc8bb7a/after-6-71.png)

Đây là đường dẫn cục bộ. Khi chuyển cho người chấm, gửi kèm ZIP. Đã kiểm tra CRC của các tệp trong gói.

- `before/` và `after/` có 36 PNG alpha mỗi thư mục. Tên dạng `ww2-6-71.png` nghĩa là WW, Columns, sáu nhân vật limited, RATE 71%. Số 0, 1, 2 lần lượt là Compact, Limited, Columns. Compact còn có một thẻ standard.
- Sáu bảng tổng hợp nền tối ở 25% có thứ tự hàng GI, HSR, ZZZ, WW. Ba cột theo thứ tự 0, 1, 2. Mỗi phiên bản có hai nhân vật ở 70%, 71% và sáu ở 71%.
- `scales/` có 48 bảng JPG đối chiếu trái trước, phải sau ở 25%, 50%, 75%, 100% cho ca hai nhân vật 71%. Ba hàng dùng nền sáng, tối và hình nền game trong repo với vệt màu bão hòa mô phỏng cảnh phức tạp. Xem ở mức zoom 100% của trình xem ảnh. Dùng PNG gốc để đánh giá alpha và độ nét.
- Điều kiện chung là Edge qua Playwright, viewport 1920 × 1080, cùng fixture React, cùng ảnh đóng gói, chờ font, giảm chuyển động để cố định hình. Từ thẻ thứ ba cố ý thiếu ảnh trang bị. Đây là dữ liệu thử, không phải hồ sơ người chơi. Bản trước lấy từ workspace có thay đổi chưa commit, không lấy từ HEAD.

## 3. Audit và quyết định thiết kế

Luồng thực tế đi từ `/obs/:game` qua ObsScreen, catalog, useObsRemoteState, nhóm nhân vật, CompactOverlay và các component SVG. SSE báo thay đổi, polling lấy snapshot. Trạng thái stale giữ dữ liệu cuối. Điểm RATE được làm tròn tại entry, điều kiện hiện hành là lớn hơn 70. Màu xanh của GI ở 70% chỉ là thang màu bình thường.

| Game | Skydive ban đầu | Quan sát và thay đổi |
|---|---:|---|
| GI | 79 | Viền vũ khí mảnh, RATE sát vạch phân cách. Giữ đường dẫn, tỷ lệ, mặt nạ và bố cục V13. Tăng nét ở góc và viền phụ, thêm ngôi sao vàng cạnh RATE. |
| HSR | 76 | CSS cuối tệp ghi đè Exo 2 bằng serif. Khôi phục Exo 2 cho chữ động, giữ mặt đồng hồ và Light Cone, thêm ray kép, nút tuyến và mũi tên dẫn hướng. Giảm vạch nhỏ trên vòng từ 144 xuống 72. |
| ZZZ | 82 | Một số mảnh sticker chạm vùng mặt. Bớt mảnh phủ, chỉnh vùng ảnh đóng gói, giữ vé nghiêng và vỏ công nghiệp. Tăng kích thước bảng Columns và thêm tia sét xanh chanh. |
| WW | 72 | Viền xám, sóng và nhãn raster chìm trên nền tối. Giữ vỏ, thay phần chữ bên trong bằng SVG động, tăng tương phản đường viền, sóng và dấu cộng hưởng. |

Giữ font cục bộ, ảnh catalog, sprite và các lớp sơn Awakened. Không thêm thư viện, font hoặc ảnh bên ngoài. Không xóa tài nguyên dựa trên tìm kiếm tĩnh vì ảnh còn được tải qua JSON, slug, SVG use và catalog. Bỏ quy tắc serif xung đột, shadow toàn cặp và đoạn thu nhỏ hàng dư thừa. Riêng bản vẽ V13 có nhiều node và ID nội bộ, chưa thay bằng bitmap hay giản lược đường nét.

## 4. P0 · Bố cục và khả năng đọc

- Thanh Compact tách nhãn trên, số dưới, giữ số tabular và chừa chỗ cho dấu RATE kể cả lúc tắt. Chiều rộng trong tối thiểu 560 đơn vị SVG khi có thanh, mỗi ô dự trù 128, chiều cao 100, tối đa bảy trường một hàng. Các hàng dùng ID riêng nhưng vẫn trỏ đúng texture chung.
- Limited tăng cụm thống kê lên 1,28 lần. Hàng featured có tối đa bốn cột cho 1–16 thẻ, sau đó tăng theo căn bậc hai. Hàng standard giữ chiều cao 104. Khoảng cách ngang 12 và 8, dọc 10. Không ép riêng hàng vào trần 1100 cũ.
- Columns bỏ giới hạn chiều cao có thể xuống 54%. Khi có bảng bên cạnh, so sánh chiều rộng cần thiết và chiều cao quy đổi theo 16:9 để chọn số cột. Sáu cặp rộng có thể chuyển từ 3 × 2 sang 2 × 3. Giữ thứ tự đọc và căn giữa hàng thiếu. Khung dọc vẫn fit theo viewBox, chưa tối ưu riêng cách chia cột cho nguồn dọc.
- Mốc thiết kế trong tọa độ Compact gồm cặp featured cao từ 146, số trên thanh 32–35, nhãn 20–24. Badge giữ kích thước theo từng bản vẽ, ví dụ GI có đường kính danh nghĩa 54 và cỡ số vũ khí 33 sau hệ số 1,5. Chữ dài vẫn phải fit. Đây là mốc ở nguồn, không thể bảo đảm kích cỡ pixel tối thiểu sau mọi phép thu của OBS. Với 6–12 cặp nên bắt đầu từ 50% và xem lại ở độ phân giải phát.
- Trang bị ưu tiên URL catalog, trường equipmentImageUrl nếu cần, ảnh thay thế và art đóng gói đúng slug. Giữ alias WW. Nếu tất cả đều lỗi, dùng hình kiếm, Light Cone, W-Engine hoặc sóng, kèm tên đầy đủ trong title và aria-label. Biểu tượng chỉ cho biết loại, không xác định được chính xác vật phẩm nếu thiếu ảnh. Không đổi mã trang bị hay số bản sao.

## 5. P1 · Chuyển động và trạng thái

LuckMark dùng trạng thái hiện có trên SVG, không tự tính RATE. GI xoay sao, HSR đi theo quỹ đạo, ZZZ bật dứt khoát, WW co giãn sóng. Dấu giữ nguyên sau 520 ms và mờ đi trong 160 ms. Thay đổi trên ngưỡng không tạo lại dấu. Giữ các lớp viền, mặt và badge riêng của từng game.

Giá trị mới được ghi ngay rồi dịch nhẹ theo chiều tăng giảm, kèm nhịp sáng. Dùng Web Animations API với 200 ms ở light, 220 ms ở ZZZ và 300 ms ở ba game còn lại. Effect hủy animation khi giá trị đổi hoặc unmount. Không thêm timer. Tôn trọng animate=0 và reduced motion. Giới hạn shimmer, comet và orbit GI còn một hoặc hai lượt. Dùng memo cho cặp thẻ, SVG defs và dữ liệu trang bị ổn định, giảm đo chữ và tránh tạo lại tspan theo từng giá trị.

## 6. Chi phí render

Đo trong Edge ở 1080p trên bản Vite dev, Compact Columns, sáu cặp, 71%, reduced motion. Hai lượt mỗi bản theo thứ tự trước, sau, sau, trước. Mỗi lượt làm nóng năm lần rồi cập nhật 30 lần, thay đồng thời số của sáu thẻ. Giá trị thời gian là trung bình của hai lượt từ CDP Performance, đơn vị ms trên cập nhật. DOM đếm phần tử con của SVG.

| Game | DOM trước → sau | Layout trước → sau | Script trước → sau |
|---|---:|---:|---:|
| GI | 2821 → 2833 | 1,09 → 1,01 | 30,59 → 30,73 |
| HSR | 754 → 653 | 0,30 → 0,32 | 27,71 → 19,35 |
| ZZZ | 431 → 443 | 0,67 → 0,77 | 22,52 → 18,61 |
| WW | 311 → 325 | 0,27 → 0,31 | 16,26 → 16,42 |

HSR giảm 101 phần tử. Các game khác tăng 12–14 phần tử. Chi phí layout của ZZZ tăng nhẹ. Số đo script dao động lớn giữa các lượt, có tác vụ khác cùng chạy và fixture tạo đối tượng mới. Không đủ bằng chứng để kết luận tốc độ tổng thể tăng. Chunk ObsScreen production hiện có JS 90,78 kB, gzip 27,44 kB và CSS 16,86 kB, gzip 3,26 kB. Chưa có mốc bundle trước. Chưa đo GPU, paint, composite, decode, tăng trưởng bộ nhớ dài hạn hay FPS trong OBS.

## 7. Kiểm thử và giới hạn

- Đạt build, lint, typecheck, quality:css, git diff --check trong phạm vi sửa. Đạt 117 unit, 22 integration, 4 architecture và 4 contract.
- Playwright chạy tests/e2e/obs-universal.mjs trên build production với API và SSE giả lập. Qua URL cũ, tham số, lựa chọn từ dashboard, alpha, 12 limited và 8 standard, 70 → 71 → gián đoạn → 72 → 70, reload ở 71 và reset. Chỉ ghi nhận một lần kích hoạt trong lần vượt ngưỡng đầu.
- Ma trận component có 432 ca, gồm bốn game × ba layout × chín số lượng 0/1/2/3/4/5/6/8/12 × bốn viewport 1280 × 720, 1920 × 1080, 2560 × 1440 và 390 × 844. Số trang bị khớp, không còn chữ ngoài viewport hay tham chiếu sơn thiếu sau 100 ms ổn định. Phép đo sớm hơn từng ghi nhận chữ ngoài biên khi đổi đội hình liên tiếp. Chưa loại trừ dịch chuyển thoáng qua trong cảnh thật.
- Tất cả 12 tổ hợp có hiệu ứng đổi số, không lặp khi 71 → 72, thử dao động 70 → 71 → 70 liên tục, ẩn đúng và không còn animation số sau 370 ms. Thử riêng loading, empty, lỗi 503, font bị chặn, ảnh hỏng và năm bộ đếm tùy chỉnh ở cả bốn game. Không kiểm định đầy đủ glyph mọi ngôn ngữ.
- Browser plugin not available. Dùng Playwright với Edge. Vite báo lỗi WebSocket HMR trong harness dev tắt HMR. Bài kiểm tra URL chạy riêng qua preview. Không có QA_ROSTER, QA_STORAGE cho các script visual/fidelity riêng tư. Không chạy trọn bộ E2E ngoài phạm vi OBS. Chưa thử OBS Studio, video gameplay chuyển động, mạng production hay toàn bộ catalog thực.

## 8. Điểm nội bộ

Điểm hiệu năng dưới đây chỉ phản ánh bằng chứng trình duyệt. Hiệu năng OBS thật **chưa xác minh**. Điểm tổng là ước lượng thiết kế, chưa được Skydive chấm lại.

| Game | Bản sắc /25 | Hoàn thiện /20 | Đọc /15 | Bố cục /10 | Motion /10 | Hiệu năng tạm tính /10 | Bảo trì /10 | Tổng |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| GI | 24 | 19 | 13 | 9 | 9 | 7 | 9 | 90 |
| HSR | 24 | 18 | 13 | 9 | 9 | 8 | 9 | 90 |
| ZZZ | 24 | 18 | 13 | 9 | 9 | 8 | 9 | 90 |
| WW | 23 | 18 | 14 | 9 | 9 | 8 | 9 | 90 |

GI giữ được chi tiết V13 nhưng DOM cao nhất. HSR có ray dễ phân biệt hơn, vẫn còn nhãn serif trong sprite. ZZZ rõ dấu sét và ít sticker hơn, vùng giá trị dài còn chật. WW cải thiện rõ nhất về chữ và đường sóng, vỏ ngoài vẫn khá mảnh ở 25%. Điểm chung dựa trên ma trận, chuyển ngưỡng, hủy hiệu ứng và việc dùng chung hạ tầng. Trừ điểm vì chưa tối ưu nguồn dọc, chưa kiểm tra chuyển động qua encoder và còn phối hợp SVG với sprite.

## 9. Tệp thay đổi

Trong `frontend/src/features/obs/` so với bản đầu phiên:

- `entry/ObsScreen.jsx`, `layouts/CompactOverlay.jsx`, `layouts/giCompactLayout.js`.
- `games/gi/GiWeaponBadge.jsx`, `games/gi/HydroCharacterCard.jsx`, `games/hsr/HsrColumns.jsx`, `games/zzz/ZzzColumns.jsx`, `games/ww/WwColumns.jsx`.
- `shared/LuckMark.jsx` mới, `shared/ColumnOutcome.jsx`, `shared/OverlayParts.jsx`, `shared/StatStripArt.jsx`, `shared/columnStatPanels.js`, `shared/giCounterMotion.js`, `shared/rosterGrid.js`.
- `styles/ObsScreen.css`, `styles/awakened.css`, `styles/gi-comet.css`, `styles/gi-luck.css`, `tests/rosterGrid.test.mjs`.

Ngoài module có `tests/e2e/obs-universal.mjs` và báo cáo này. Các thay đổi có sẵn, kể cả StatPanelImage.jsx, được giữ lại.

## 10. Kiểm tra thủ công, rollback và bước tiếp

1. Tạo scene thử với Browser Source 1920 × 1080. Sao chép từng URL từ dashboard, bật stats, engines và animation. Đặt dưới nguồn lần lượt nền trắng, đen và clip chiến đấu nhiều hiệu ứng. Xác nhận vùng ngoài khung xuyên nền.
2. Trên tài khoản thử, chọn 2, 6, 12 nhân vật. Đặt kích thước hiển thị 1920 × 1080, 1440 × 810, 960 × 540, 480 × 270. Xem bản ghi ở tỷ lệ thật, kiểm tra số đếm 9 → 10 → 9, mặt nhân vật, chữ ký và vật phẩm.
3. Đặt WIN/LOSS 70/30, 71/29, 72/28 rồi 70/30. Kiểm tra dấu cạnh RATE, thử reload, gián đoạn kết nối, cập nhật nhanh, reset, animate=light và animate=0. Theo dõi Stats của OBS và bộ nhớ trong phiên dài.
4. Nếu cần rollback, lưu bản diff và tệp chưa theo dõi hiện tại trước. So với [bản chụp module đầu phiên](file:///C:/Users/phamt/.codex/visualizations/2026/12/21/01a2975d-be25-7803-b9f8-748dcdc8bb7a/original), hoàn tác chọn lọc từng hunk của đợt này, gỡ LuckMark sau khi bỏ import và tách riêng phần test SSE mới. Không reset toàn repo hoặc phục hồi nguyên tệp từ HEAD khi có thay đổi của người dùng. Chạy lại build và obs-universal.
5. Vòng sau ưu tiên Skydive chấm mù từng game, đo OBS trên máy phát thực, thử nhiều tỷ lệ nguồn và bổ sung fixture catalog hợp lệ cho các slug còn thiếu. Nếu cần tăng khả năng đọc ở 25%, nên có cấu hình mật độ do người phát chọn.
