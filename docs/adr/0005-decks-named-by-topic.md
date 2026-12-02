# 5. Bộ từ không có tiêu đề, được gọi theo chủ đề và trình độ

- Trạng thái: Accepted
- Ngày: 2026-12-02

## Bối cảnh

Sau ADR 0004, mỗi Curated Deck có thể có một Vocabulary Topic, nhưng vẫn giữ tiêu đề và mô tả riêng. Các bộ TOEIC A1 lấy đúng tên chủ đề làm tiêu đề, nên trang khoá học hiện cùng một tên hai lần: ở nhóm chủ đề và ở bộ bên trong. Tiêu đề và mô tả không thêm thông tin gì ngoài chủ đề và trình độ, mà Operator vẫn phải viết và giữ chúng khớp với chủ đề.

## Quyết định

Curated Deck không còn tiêu đề và mô tả. Mỗi Deck có đúng một Vocabulary Topic, bắt buộc, và một trình độ. Trong một Course, mỗi cặp trình độ và Vocabulary Topic có nhiều nhất một Deck, kể cả Deck nháp hay đã ẩn; cơ sở dữ liệu giữ điều này bằng một chỉ mục duy nhất. Nơi hiện Deck, người ta đọc nó theo tên chủ đề, kèm Course và trình độ khi cần phân biệt.

Slug của Deck cũ giữ nguyên. Deck mới lấy slug từ trình độ và key chủ đề.

Khi chuyển đổi, các Deck chưa có chủ đề được gán chủ đề hợp với từ của chúng; Deck Nền tảng đã ẩn, gộp nhiều chủ đề và đã được thay bằng các bộ A1, bị xoá. Nếu còn Deck nào chưa có chủ đề thì migration báo lỗi để gán bằng tay, chứ không tự xoá.

## Hệ quả

- Muốn có hai bộ cùng chủ đề ở một trình độ thì phải gộp chúng, hoặc thêm một Vocabulary Topic mới (sửa code, ADR 0004).
- File nội dung dùng `topic` thay cho `title` và `description`; import bỏ qua Deck mà Course đã có bộ cùng trình độ và chủ đề.
- Trang khoá học hiện mỗi chủ đề một lần, với một dòng cho mỗi trình độ.
