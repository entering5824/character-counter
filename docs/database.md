# Database Design — ERD MongoDB

[Mục lục](../README.md)

Sơ đồ logic dùng scope để viết gọn bộ ba userId, game, counterId. MongoDB lưu từng trường riêng. Quan hệ dưới đây do ứng dụng quản lý.

~~~mermaid
erDiagram
  users ||--o{ scores : owns
  scores ||--o{ pull_events : records
  scores ||--o{ mutation_receipts : acknowledges
  users {
    ObjectId _id PK
    string username UK
    boolean active
    number sessionVersion
  }
  scores {
    ObjectId userId FK
    string game
    string counterId
    number revision
    object summary
    array customCounters
  }
  pull_events {
    ObjectId userId
    string game
    string counterId
    number revision
    number sequence
    string kind
    string entity
    number delta
  }
  mutation_receipts {
    ObjectId userId
    string game
    string counterId
    string clientMutationId
    number revision
    date expiresAt
  }
  characters {
    string game
    string slug
    string rosterUpdatedBy
  }
  security_state {
    date expiresAt
  }
~~~

## Khóa và vòng đời
|Collection|Ràng buộc và mục đích|
|---|---|
|users|username duy nhất. Dùng _id làm chủ điểm|
|characters|Duy nhất theo game và slug. Danh mục chung được tra theo game, không phụ thuộc một người dùng|
|scores|Một bản ghi mỗi scope. customCounters nhúng các mục id, label, value. Thiếu trường tương đương danh sách rỗng|
|pull_events|Duy nhất theo scope, revision, sequence. Index phụ theo scope và timestamp, theo game và entity|
|mutation_receipts|Duy nhất theo scope và clientMutationId. Index theo scope và revision, TTL trên expiresAt|
|security_state|Trạng thái giới hạn truy cập tạm thời, TTL trên expiresAt|

[Định nghĩa index](../backend/src/db/indexes.mjs) kiểm tra thứ tự trường, unique và TTL. Khi verify báo sai tùy chọn, dừng triển khai để đánh giá index hiện có.

## Đọc lịch sử
Sắp xếp revision và sequence giảm dần. Một revision có thể có nhiều sự kiện hoặc chỉ cập nhật tổng kết. Dữ liệu nhập cũ có thể có timestamp rỗng. Khi tính tổng theo thời gian, tách lượt thực, điều chỉnh âm và dữ liệu nhập. Xem [cách dựng lại lịch sử](../backend/src/modules/counters/events.mjs) và [quy trình di chuyển](deployment.md).
