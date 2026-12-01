# 3. Thư viện từ dùng chung, bộ từ chỉ tham chiếu Word

- Trạng thái: Accepted
- Ngày: 2026-12-01

## Bối cảnh

Ban đầu mỗi Word thuộc đúng một Deck: Curated Word nằm trong Curated Deck, Personal Word nằm trong Personal Deck. Lutrish nay mở rộng sang Oxford 3000/5000, IELTS, TOEIC và từ học thuật, nên cùng một từ (ví dụ "meeting (n)") xuất hiện ở nhiều bộ. Learner còn lưu từ từ Luyện dịch và Từ điển vào nhiều danh sách riêng. Nếu Word vẫn thuộc Deck thì một từ sẽ có nhiều bản, Learner có nhiều Card cho cùng một từ và tiến độ bị chia nhỏ.

## Quyết định

Có một **Word Library** dùng chung: mỗi Library Word chỉ có một bản. Curated Deck và Word List chỉ tham chiếu Word. Learner có nhiều nhất một Card cho mỗi Word. Personal Word chỉ dùng cho từ thư viện chưa có.

## Hệ quả

- Học một Word ở bộ này thì bộ khác chứa Word đó tính là đã học.
- Gỡ Word khỏi Deck không còn cần "retire" để giữ lịch sử ôn, vì Card trỏ vào Word chứ không vào Deck.
- Sửa nội dung một Library Word ảnh hưởng mọi bộ chứa nó, nên Operator cần thấy Word đang nằm ở những bộ nào.
- Đổi lại về mô hình Word thuộc Deck sẽ phải tách Card và gộp dữ liệu, nên quyết định này khó đảo ngược.
- Thay thế phần "Word bị gỡ khỏi Deck thì được retire" trong ADR 0002.
