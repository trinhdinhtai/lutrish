# Glossary

Ngôn ngữ chung của Lutrish — ứng dụng học từ vựng tiếng Anh cho người Việt đi làm.

Các thuật ngữ dưới đây dùng trong code, tài liệu và khi trao đổi. Trên giao diện, kể cả trang của Operator, luôn dùng tên tiếng Việt thân thiện (ví dụ "chủ đề" thay cho Topic, "bài đọc" thay cho Passage), không hiện tên tiếng Anh.

## Learner (Người học)

Người dùng có tài khoản, học từ vựng trong ứng dụng. Đối tượng chính: người Việt đi làm, trình độ A2–B1.

_Tránh_: người dùng, user.

## Operator (Người vận hành)

Người soạn, duyệt và đăng nội dung dùng chung (**Curated Deck**, **Passage**) cho mọi **Learner**.

_Tránh_: admin.

## Deck (Bộ từ)

Một tập hợp Word được học cùng nhau.

- **Curated Deck** — bộ từ theo chủ đề do **Operator** soạn và đăng, dùng chung cho mọi Learner. Curated Deck ở trạng thái nháp thì Learner không thấy; Deck đã ẩn thì Learner mới không đăng ký được, còn Learner đang học vẫn học tiếp.
- **Personal Deck** — bộ từ do Learner tự tạo và tự thêm từ. Một Learner có thể có nhiều Personal Deck.

Learner không thấy các tên tiếng Anh này. Trên giao diện người học, Curated Deck gọi là **"Bộ từ của Lutrish"**, Personal Deck gọi là **"Bộ từ của tôi"**. Khi không cần phân biệt hai loại thì nói chung là "bộ từ".

## Enrollment (Đăng ký học)

Việc một Learner đang học một Deck. Enrollment có thể **tạm dừng**: Card của Deck đó không vào Daily Review nhưng giữ nguyên lịch sử, học lại thì tiếp tục từ chỗ cũ.

## Word (Từ)

Nội dung cần học, ứng với **một nghĩa**: từ tiếng Anh + loại từ + nghĩa tiếng Việt, kèm phiên âm IPA, câu ví dụ và audio phát âm. "book (n)" và "book (v)" là hai Word khác nhau. Word là nội dung, không mang tiến độ của ai.

- **Curated Word** — Word trong Curated Deck, dùng chung, Learner chỉ đọc. Gỡ một Curated Word khỏi Deck là **retire** nó: Word không còn được học nữa nhưng lịch sử ôn vẫn giữ.
- **Personal Word** — Word do một Learner tự thêm, riêng tư và chỉ Learner đó sửa được. Hai Learner cùng thêm một từ là hai Personal Word khác nhau.

## Card (Thẻ)

Thẻ ôn tập riêng của một Learner cho một Word, theo một chiều hỏi. Card mang lịch ôn và độ nhớ của Learner đó. Hiện chỉ có chiều **nhận diện**: thấy từ tiếng Anh, nhớ nghĩa tiếng Việt.

_Tránh_: dùng "từ" khi ý là Card — "từ đến hạn" thực chất là Card đến hạn.

## Word đã học

**Word** đã được đưa vào học, tức đã thành **Card** của Learner.

_Tránh_: từ đã thuộc, từ đã giới thiệu.

## New Word Limit (Giới hạn từ mới)

Số Word mới tối đa được đưa vào học mỗi ngày từ các Deck của Learner (mặc định 10, Learner chỉnh được). Word chỉ trở thành Card khi được đưa vào học.

## Daily Review (Ôn tập hằng ngày)

Phiên học mỗi ngày gồm các Card đến hạn và các Word mới trong New Word Limit.

## Rating (Tự chấm)

Đánh giá của Learner sau khi lật Card: **Quên / Khó / Được / Dễ**. Rating quyết định lần ôn tiếp theo của Card.

## Studied Day (Ngày đã học)

Một ngày (theo múi giờ của Learner) mà Learner hoặc đã ôn ít nhất 10 lượt Card, hoặc đã ôn ít nhất 1 lượt và học xong **Daily Review** hôm đó (hết cả Card đến hạn lẫn Word mới) — điều kiện nào đến trước. Ngày không có lượt ôn nào không phải Studied Day. Luyện dịch không tính.

## Streak (Chuỗi ngày học)

Số Studied Day liên tiếp kết thúc ở hôm nay, hoặc ở hôm qua nếu hôm nay chưa phải Studied Day — Streak không mất giữa ngày khi Learner chưa kịp học.

## Topic (Chủ đề)

Lĩnh vực công việc mà một **Curated Deck** hoặc **Passage** thuộc về, ví dụ Họp hành hay IT & Phần mềm. Danh sách Topic dùng chung và do **Operator** quản lý.

## Passage (Bài đọc)

Một đoạn văn tiếng Anh kèm bản tiếng Việt khớp nhau từng **Sentence**, có cấp độ (A1, A2…), độ dài và **Topic**. Passage do **Operator** đăng thì dùng chung; Passage riêng do một **Learner** tạo chỉ Learner đó thấy, trừ khi họ đề xuất và Operator đăng.

Độ dài của Passage đo bằng số **Sentence**:

- **Ngắn** — 4 đến 6 Sentence, khoảng 80 từ tiếng Anh.
- **Vừa** — 8 đến 12 Sentence, khoảng 180 từ tiếng Anh.
- **Dài** — 15 đến 20 Sentence, khoảng 350 từ tiếng Anh.

_Tránh_: bài, đoạn văn, bài dịch.

## Sentence (Câu)

Một cặp đoạn tiếng Anh – tiếng Việt ở một vị trí cố định trong **Passage**; là đơn vị để luyện dịch. Một Sentence có thể gồm nhiều câu theo dấu chấm.

## Accepted Translation (Đáp án)

Một bản dịch được chấp nhận của một **Sentence** theo một chiều dịch (Anh → Việt hoặc Việt → Anh): ban đầu là chính đoạn bên kia của Sentence, sau đó có thêm các bản dịch của Learner được AI chấm đúng.

_Tránh_: đáp án mẫu, bản dịch chuẩn.

