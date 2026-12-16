import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // docker/Dockerfile and Hugging Face Spaces run the standalone server. Vercel builds its own output and must not get this setting;
  // NEXT_STANDALONE=0 gives a plain build that `next start` can serve (used by the CI smoke test).
  ...(process.env.VERCEL || process.env.NEXT_STANDALONE === "0" ? {} : { output: "standalone" as const }),
  cacheComponents: false,
  partialPrefetching: false,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
      // API answers are per-request: never let a shared cache keep them
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
