import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Zero-Trust CRM serves session-scoped, IP-checked, masked payloads per request.
  // Keeping cacheComponents disabled avoids caching sensitive state across users.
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
