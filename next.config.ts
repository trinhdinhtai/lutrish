import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The English paths the app used before its paths were in Vietnamese, kept
  // so old bookmarks and sign-in emails still land on the right page.
  async redirects() {
    return [
      { source: "/sign-in", destination: "/dang-nhap", permanent: true },
      { source: "/learn/decks", destination: "/hoc/bo-tu", permanent: true },
      { source: "/learn/review", destination: "/hoc/on-tap", permanent: true },
      { source: "/learn/progress", destination: "/hoc/tien-do", permanent: true },
      { source: "/learn", destination: "/hoc", permanent: true },
      { source: "/admin", destination: "/quan-ly", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
