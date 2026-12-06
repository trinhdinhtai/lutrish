import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { OfflineNotice, RegisterServiceWorker } from "@/components/connection";
import { THEME_COLOR } from "./manifest";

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
  // Added to the home screen on iOS, Lutrish opens full screen like an app.
  appleWebApp: { capable: true, title: "Lutrish", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <OfflineNotice />
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
