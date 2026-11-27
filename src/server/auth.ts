import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins/magic-link";
import * as schema from "@/db/schema";
import { db } from "./db";
import { sendEmail } from "./email";

const MAGIC_LINK_MINUTES = 5;

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh once a day
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      prompt: "select_account",
    },
  },
  plugins: [
    magicLink({
      expiresIn: MAGIC_LINK_MINUTES * 60,
      sendMagicLink: async ({ email, url }) => {
        const footer = `Liên kết hết hạn sau ${MAGIC_LINK_MINUTES} phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.`;
        await sendEmail({
          to: email,
          subject: "Đăng nhập Lutrish",
          text: `Bấm vào liên kết sau để đăng nhập Lutrish:\n${url}\n\n${footer}`,
          html: `<p>Bấm vào nút dưới đây để đăng nhập Lutrish.</p><p><a href="${escapeHtml(url)}">Đăng nhập</a></p><p>${footer}</p>`,
        });
      },
    }),
    nextCookies(), // must stay last
  ],
});
