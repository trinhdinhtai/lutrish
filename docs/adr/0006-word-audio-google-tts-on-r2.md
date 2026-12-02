# 6. Audio phát âm: Google Cloud TTS, lưu trên Cloudflare R2

- Trạng thái: Accepted
- Ngày: 2026-12-02

## Bối cảnh

Mỗi Word cần audio phát âm giọng Anh và giọng Mỹ (#57). Audio tạo một lần cho mỗi Word và mỗi giọng, rồi dùng chung cho mọi Learner. Hiện có khoảng 900 Word, tức khoảng 1.800 file, và số Word còn tăng khi thêm Curated Deck.

Cần chọn cách tạo audio và nơi lưu:

- **Giọng đọc của trình duyệt** (Web Speech API): miễn phí, nhưng chất lượng tùy máy và nhiều máy không có giọng Anh.
- **Gemini TTS**: project đã có key, nhưng giọng Anh hay Mỹ chỉ chỉnh được bằng prompt, nên không ổn định.
- **Vercel Blob** (ticket #13 cũ): gói Hobby chỉ cho 2.000 lần upload mỗi tháng. Lần tạo đầu đã dùng gần hết hạn mức này. Vượt hạn mức thì Blob bị khóa 30 ngày và mọi audio ngừng phát.
- **Lưu MP3 trong Postgres**: không giới hạn upload, nhưng phải tự viết route trả file và tự lo cache, đồng thời tốn băng thông của DB.

## Quyết định

- Tạo audio bằng **Google Cloud Text-to-Speech**, với giọng `en-GB` và `en-US` chọn sẵn. Gọi REST API bằng API key, không cần SDK.
- Lưu file MP3 trên **Cloudflare R2**, trong một bucket công khai. Upload qua API tương thích S3. Gói miễn phí của R2 cho 10 GB lưu trữ, 1 triệu lần upload mỗi tháng và tải về miễn phí.
- Tên file là hash của term và giọng. Hai Word cùng chữ dùng chung một file. Đổi chữ thì ra tên file mới, nên tạo lại audio (#31) chỉ là tạo file cho tên mới.
- Tạo audio và lưu file đều đi qua adapter. Test dùng adapter giả.

## Hệ quả

- Thêm hai nhà cung cấp mới, kèm biến môi trường cho Google TTS và R2.
- Tạo audio lỗi không chặn việc lưu Word. Word chưa có audio vẫn hiện bình thường, và có script tạo bù cho các Word còn thiếu.
- Muốn đổi nơi lưu (Vercel Blob, S3, Postgres) chỉ cần viết adapter mới rồi chép file sang, nên quyết định này dễ đảo ngược.
- Thay phần "Google Cloud TTS và Vercel Blob" trong #13.
