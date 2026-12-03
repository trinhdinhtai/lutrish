import type { Metadata } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

// Designed for Vietnamese: diacritics sit cleanly at every weight.
const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
});

// The English Word being learned, set large: a display face with optical
// sizes, so the Word stands apart from the Vietnamese around it. Only for
// the term itself; it has no IPA glyphs.
const bricolage = Bricolage_Grotesque({
  variable: "--font-term",
  subsets: ["latin"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: "Lutrish",
  description: "Học từ vựng tiếng Anh công việc bằng lặp lại ngắt quãng",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
