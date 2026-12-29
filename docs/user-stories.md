# User Stories & Acceptance Criteria — Câu chuyện và tiêu chí nghiệm thu

[Mục lục](../README.md)

|Mã|Nhu cầu|Cho trước|Khi|Thì|QA|
|---|---|---|---|---|---|
|US1|Tôi muốn tiếp tục buổi đếm sau khi đăng nhập|Có điểm GI và ZZZ riêng|Đổi game rồi tải lại GI|GI giữ số cũ, ZZZ không thay đổi|T01–02|
|US2|Tôi muốn tránh cộng hai lần khi mạng chậm|Máy chủ đã ghi nhưng mất phản hồi|Gửi lại cùng mã|Chỉ một lần tăng có hiệu lực|T03|
|US3|Tôi muốn giữ lượt mới từ máy khác|Hai tab cùng mở|Tab cũ reset sau khi tab kia tăng|Báo xung đột và giữ lượt mới|T04|
|US4|Tôi muốn khán giả theo dõi trực tiếp|Nguồn OBS đang mở|Tôi tăng điểm|Nguồn cập nhật đúng kênh, khách không thể sửa|T05–06|
|US5|Tôi muốn đổi tên mục tiêu|Nhãn LIVE có giá trị 2|Đổi thành LIVE-2|Số vẫn là 2, không sinh mục thứ hai|T07|
|US6|Tôi muốn bảo vệ danh mục chung|Tài khoản thiếu settings|Gửi thay đổi roster|Từ chối, danh mục giữ nguyên|T08|
|US7|Tôi muốn lưu dữ liệu trước khi rời dịch vụ|Đã đồng bộ|Xuất JSON rồi xóa tài khoản thử|Tệp đọc được, phiên cũ mất hiệu lực|T09|
|US8|Tôi muốn tự lấy lại tài khoản|Đã lưu mã khôi phục|Đặt mật khẩu mới|Đăng nhập được bằng mật khẩu mới, mã cũ không dùng lại được|T10|

Mỗi tiêu chí phải được kiểm tra trên dữ liệu cách ly. Ghi lại game, revision và kết quả thực tế trong [biên bản thử](testing.md).
