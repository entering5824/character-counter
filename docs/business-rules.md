# Business Rules — Quy tắc nghiệp vụ

[Mục lục](../README.md)

|Mã|Quy tắc|Ví dụ hoặc ngoại lệ|
|---|---|---|
|R01|Phạm vi điểm là userId, game, counterId|Hai tài khoản có cùng counterId vẫn độc lập. Mặc định là default|
|R02|Chủ ghi lấy từ phiên|Nếu owner gửi kèm không khớp, mutate và reset trả 409|
|R03|Một mã thao tác chỉ đại diện cho một ý định trong cùng phạm vi|Mất phản hồi thì gửi lại cùng mã. Lần bấm mới cần mã mới. Biên nhận mới có hạn 30 ngày|
|R04|Reset cần expectedRevision và clientMutationId|summary xóa giá trị tổng kết, selection chỉ tác động các khóa chọn, all đặt lại toàn bộ trong phạm vi|
|R05|Đặt lại không xóa nhật ký sự kiện đã ghi|Khi dựng lại lịch sử hiện hành phải xét mốc reset. Sửa giảm loại lượt tương ứng gần nhất|
|R06|Tối đa 5 bộ đếm riêng trong một phạm vi|Nhãn 1–10 ký tự A–Z, 0–9, khoảng trắng hoặc dấu gạch ngang. Không trùng hoặc dùng tên dành riêng|
|R07|Đổi tên giữ ID và số. Reset summary hoặc all giữ nhãn|Giá trị dương được hiển thị trên OBS. Bộ đếm riêng không cộng vào tổng nhân vật|
|R08|Roster dùng chung theo game|Quyền sửa điểm cá nhân không cấp quyền đổi roster. expectedPoolRevision khác expectedRevision|
|R09|Trạng thái OBS công khai chỉ đọc|Người biết biệt danh có thể xem điểm. URL không cấp quyền sửa|
|R10|Lịch sử thuộc chủ phiên|Phân trang theo revision và sequence. Không suy đoán thời điểm quay từ thời gian nhập dữ liệu cũ|

Đối chiếu [dịch vụ đếm](../backend/src/modules/counters/service.mjs) và [tuyến HTTP](../backend/src/http/counters-routes.mjs) khi thay đổi quy tắc.
