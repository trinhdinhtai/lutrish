# 8. Bài chính tả: loại nội dung riêng, AI soạn và Google TTS đọc

- Trạng thái: Accepted
- Ngày: 2026-12-09

## Bối cảnh

Flumii thêm Luyện chính tả (Dictation): Learner nghe từng câu rồi gõ lại. Cần chọn nguồn bài và cách lưu bài.

Nguồn bài:

- **Lấy từ trang luyện chính tả có sẵn hoặc đề thi thật**: nhiều bài ngay, nhưng audio, bản chép lời và bản dịch có thể có bản quyền.
- **Video YouTube**: giọng thật, nhưng cần quyền dùng lời thoại, mốc thời gian từng câu và trình phát riêng. Video cũng có thể bị gỡ bất cứ lúc nào.
- **Nguồn có giấy phép mở**: giọng thật, nhưng phải kiểm tra giấy phép từng nguồn và cắt audio theo câu.
- **AI soạn, TTS đọc**: giọng máy, nhưng dùng lại được cách làm của Passage và audio phát âm (ADR 0006).

Cách lưu bài: thêm audio vào Passage, hoặc tạo loại nội dung riêng. Passage đã có câu, bản dịch và trình độ, nhưng viết để đọc và dịch, không có người nói, và một Sentence có thể gồm nhiều câu nên quá dài để nghe một lượt rồi gõ.

## Quyết định

- **Dictation Lesson** là loại nội dung riêng, gồm các **Dictation Line**, không dùng chung bảng với Passage.
- AI soạn nháp, Operator duyệt, sửa và đăng trong ứng dụng (ADR 0002).
- Google Cloud TTS đọc từng Dictation Line bằng giọng Anh và giọng Mỹ, mỗi giọng có một nam và một nữ. File lưu trên R2 như audio của Word.
- Bài mô phỏng dạng TOEIC hay IELTS thì viết mới, không chép đề.
- Bản đầu không có bài video.

## Hệ quả

- Mỗi câu có file audio riêng, nên không cần cắt audio hay lưu mốc thời gian. "Nghe cả bài" là phát lần lượt các câu.
- Khác với Word, bài thiếu audio thì không đăng được, vì không có audio thì không luyện được.
- Dictation Lesson và Passage có vài phần giống nhau (trình độ, trạng thái nháp/đăng/ẩn). Chấp nhận trùng một ít để hai loại thay đổi độc lập.
- Learner chỉ nghe giọng máy. Muốn thêm giọng thật hay video thì cần xem lại quyền sử dụng và quyết định này.
