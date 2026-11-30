# Lutrish

Ứng dụng học từ vựng tiếng Anh công việc bằng lặp lại ngắt quãng, dành cho người Việt đi làm. Thuật ngữ nghiệp vụ: xem `GLOSSARY.md`. Quyết định kiến trúc: `docs/adr/`.

Stack: Next.js (App Router), Tailwind + shadcn/ui, Drizzle + Postgres (Neon), Better Auth.

## Chạy ở máy

1. `pnpm install`
2. `docker compose up -d`: chạy Postgres (cổng 5432) và Mailpit (hộp thư ở http://localhost:8025).
3. Sao chép `.env.example` thành `.env` và điền:
   - `BETTER_AUTH_SECRET`: tạo bằng `openssl rand -base64 32`.
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: OAuth client trên Google Cloud, redirect URI `http://localhost:3000/api/auth/callback/google`. Chưa có thì vẫn đăng nhập được bằng magic link.
   - `DATABASE_URL` và `MAILPIT_URL` đã trỏ sẵn vào Docker. `RESEND_API_KEY` để trống khi dev: email magic link sẽ vào Mailpit.
4. `pnpm db:migrate` để tạo bảng, rồi `pnpm db:import-decks` để nạp Curated Deck.
5. `pnpm dev` rồi mở http://localhost:3000.

## Script

| Lệnh | Việc |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm typecheck` | Kiểm tra kiểu |
| `pnpm lint` | ESLint |
| `pnpm test` | Test lõi nghiệp vụ (PGlite, không cần database) |
| `pnpm db:generate` | Sinh migration từ `src/db/schema.ts` |
| `pnpm db:migrate` | Áp migration vào `DATABASE_URL` |
| `pnpm db:import-decks` | Import Curated Deck từ `content/decks/` vào `DATABASE_URL` |
| `pnpm db:set-operator <email> [--off]` | Bật (hoặc tắt với `--off`) cờ Operator cho tài khoản có email đó; tài khoản cần đăng nhập ít nhất một lần |

## Curated Deck

Mỗi Curated Deck là một file JSON trong `content/decks/` (mẫu: `hop-hanh.json`):

```json
{
  "slug": "hop-hanh",
  "title": "Họp hành",
  "description": "Từ vựng để tham gia và điều phối các cuộc họp công việc.",
  "words": [
    {
      "key": "agenda-n",
      "term": "agenda",
      "partOfSpeech": "n",
      "meaning": "chương trình họp",
      "ipa": "/əˈdʒendə/",
      "example": "Let's go through the agenda before we start.",
      "exampleTranslation": "Chúng ta cùng xem qua chương trình họp trước khi bắt đầu nhé."
    }
  ]
}
```

- `slug` (Deck) và `key` (Word) là khóa ổn định: chỉ gồm chữ thường, số và dấu gạch ngang. Đừng đổi khóa sau khi đã import, vì đổi khóa nghĩa là retire Word cũ và tạo Word mới.
- `partOfSpeech` là một trong: `n`, `v`, `adj`, `adv`, `prep`, `conj`, `pron`, `det`, `phrase`, `phrasal verb`. Mỗi nghĩa là một Word riêng ("book" n và v là hai Word, khóa `book-n` và `book-v`).
- Import lại an toàn: Word mới được tạo, Word sửa nội dung được cập nhật tại chỗ, Word bị gỡ khỏi file được đánh dấu retired (không xóa) và quay lại nếu thêm lại vào file. Chạy hai lần liên tiếp không đổi gì.
- Muốn gỡ cả một Deck thì giữ file và xóa hết `words`: import sẽ retire toàn bộ Word. Xóa hẳn file thì import bỏ qua Deck đó, Deck vẫn hiện với Word cũ.
- File sai định dạng thì không import gì cả, script liệt kê từng lỗi kèm tên file và vị trí.

## Cấu trúc

- `src/core/`: lõi nghiệp vụ. Nhận database và đồng hồ qua injection; mọi quy tắc nghiệp vụ nằm ở đây. Đây là seam kiểm thử duy nhất: test gọi `createTestCore()` để chạy lõi trên PGlite với migration thật và đồng hồ điều khiển được.
- `src/db/schema.ts`: schema Drizzle (bảng của Better Auth và bảng nghiệp vụ). Migration nằm trong `drizzle/`.
- `src/server/`: lớp mỏng phía server: kết nối database, Better Auth, gửi email, `requireLearner()`.
- `src/app/`: trang và route handler, chỉ xác thực Learner rồi gọi lõi.
