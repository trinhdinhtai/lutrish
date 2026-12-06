import type { MetadataRoute } from "next";

/** The teal of the logo's ground, and of --primary. */
export const THEME_COLOR = "#0d7480";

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
    theme_color: THEME_COLOR,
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
