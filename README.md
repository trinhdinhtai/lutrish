# Lutrish

Ứng dụng học từ vựng tiếng Anh công việc bằng lặp lại ngắt quãng, dành cho người Việt đi làm. Thuật ngữ nghiệp vụ: xem `GLOSSARY.md`. Quyết định kiến trúc: `docs/adr/`.

Stack: Next.js (App Router), Tailwind + shadcn/ui, Drizzle + Postgres (Neon), Better Auth.

## Chạy ở máy

1. `pnpm install`
2. Sao chép `.env.example` thành `.env` và điền:
   - `DATABASE_URL`: connection string Postgres (Neon).
   - `BETTER_AUTH_SECRET`: tạo bằng `openssl rand -base64 32`.
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: OAuth client trên Google Cloud, redirect URI `http://localhost:3000/api/auth/callback/google`.
   - `RESEND_API_KEY`: bỏ trống khi dev, liên kết magic link sẽ được in ra console của server.
3. `pnpm db:migrate` để tạo bảng.
4. `pnpm dev` rồi mở http://localhost:3000.

## Script

| Lệnh | Việc |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm typecheck` | Kiểm tra kiểu |
| `pnpm lint` | ESLint |
| `pnpm test` | Test lõi nghiệp vụ (PGlite, không cần database) |
| `pnpm db:generate` | Sinh migration từ `src/db/schema.ts` |
| `pnpm db:migrate` | Áp migration vào `DATABASE_URL` |

## Cấu trúc

- `src/core/`: lõi nghiệp vụ. Nhận database và đồng hồ qua injection; mọi quy tắc nghiệp vụ nằm ở đây. Đây là seam kiểm thử duy nhất: test gọi `createTestCore()` để chạy lõi trên PGlite với migration thật và đồng hồ điều khiển được.
- `src/db/schema.ts`: schema Drizzle (bảng của Better Auth và bảng nghiệp vụ). Migration nằm trong `drizzle/`.
- `src/server/`: lớp mỏng phía server: kết nối database, Better Auth, gửi email, `requireLearner()`.
- `src/app/`: trang và route handler, chỉ xác thực Learner rồi gọi lõi.
