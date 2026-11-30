# 2. Nội dung dùng chung soạn trong ứng dụng, file trong repo chỉ để nạp ban đầu

- Trạng thái: Accepted
- Ngày: 2026-11-30

Ban đầu Curated Deck được soạn thành file JSON trong repo và đồng bộ bằng script import: sửa trong file thì cập nhật Word tại chỗ, xoá khỏi file thì retire Word. Cách đó có quản lý phiên bản và duyệt qua pull request, nhưng mỗi lần sửa nội dung lại phải đi qua repo. Sắp tới còn có Passage, loại nội dung mà Learner đề xuất được và có Accepted Translation tăng dần, nên không thể là file tĩnh. Vì vậy mọi nội dung dùng chung (Curated Deck và Passage, cả hai đều có trong MVP) đều được soạn, duyệt và đăng qua trang admin trong ứng dụng, và database là nguồn dữ liệu chính. Script import chỉ còn dùng để **tạo Deck mới** từ file. Gặp slug đã có thì script bỏ qua, để không bao giờ ghi đè bản sửa trong ứng dụng.

## Hệ quả

- Ứng dụng có vai trò Operator (cờ trên tài khoản, chỉ bật được qua database hoặc script) và trang `/admin` ngay trong MVP.
- File trong `content/decks/` không còn phản ánh nội dung đang chạy. Muốn biết nội dung thật thì xem database. Dữ liệu trong database cần được sao lưu như dữ liệu chính.
- Deck có các trạng thái nháp, đã đăng và ẩn. Word bị gỡ khỏi Deck thì được retire chứ không xoá, để giữ lịch sử ôn của Learner. Passage đã đăng giữ cố định mã của từng Sentence.
