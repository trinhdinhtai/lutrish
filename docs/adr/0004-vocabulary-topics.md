# 4. Chủ đề từ vựng là danh sách cố định, tách khỏi chủ đề bài đọc

- Trạng thái: Accepted
- Ngày: 2026-12-02

## Bối cảnh

Trước đây có một danh sách Topic do Operator quản lý, dùng chung cho cả Curated Deck lẫn Passage. Hai mảng cần hai kiểu chủ đề khác nhau. Từ vựng cần chủ đề ngữ nghĩa, dùng chung cho mọi Course (TOEIC, IELTS, CEFR…), để trang khoá học nhóm các bộ theo chủ đề. Luyện dịch cần chủ đề theo tình huống, ví dụ Họp hành hay Du lịch. Một danh sách chung buộc hai mảng phải dùng cùng cách chia, và danh sách mà Operator tự thêm dễ lệch giữa các khoá.

## Quyết định

Curated Deck dùng **Vocabulary Topic**: một danh sách cố định 21 chủ đề trong code (`VOCABULARY_TOPICS`), mỗi chủ đề có key không dấu ổn định và tên hiển thị. Deck lưu key (cột `deck.topic_key`) hoặc không có chủ đề. Bảng `topic` do Operator quản lý chỉ còn dùng cho Passage.

Khi chuyển đổi, Deck nào có Topic cũ trùng tên (không phân biệt hoa thường) với một Vocabulary Topic thì nhận key đó; Deck còn lại không có chủ đề.

## Hệ quả

- Thêm, đổi tên hay sắp lại Vocabulary Topic cần sửa code và triển khai, không làm trong trang quản lý được.
- Key là một phần dữ liệu đã lưu: đổi hay bỏ một key cần migration cho các Deck đang dùng nó.
- Trang khoá học nhóm Deck theo thứ tự của danh sách, không theo tên, nên thứ tự đó do người viết danh sách quyết định.
- Deck có Topic cũ không khớp tên nào mất chủ đề sau khi chuyển; Operator phải gán lại.
