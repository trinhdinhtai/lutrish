import type { MetadataRoute, Viewport } from "next";

/**
 * The phone's status bar when Lutrish runs as an app: in the light theme the
 * teal of the logo's ground and of --primary; in the dark theme the dark
 * ground (.dark --background in globals.css), so no teal band sits over it.
 */
export const THEME_COLORS = { light: "#0d7480", dark: "#0f1a1f" } as const;

/**
 * The status bar colour for the device's own scheme. When a Learner picks a
 * theme unlike the device's, ThemeColorSync rewrites it to match.
 */
export const themeColor: Viewport["themeColor"] = [
  { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
  { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
];

/**
 * Lets a Learner add Lutrish to the home screen and open it as an app. There
 * is no offline mode: public/sw.js only shows a page saying the app needs a
 * connection.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lutrish",
    short_name: "Lutrish",
    description: "Học từ vựng tiếng Anh bằng lặp lại ngắt quãng",
    lang: "vi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f9fa",
    theme_color: THEME_COLORS.light,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
