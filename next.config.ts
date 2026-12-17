import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (database lokal) hanya dipakai saat development; jangan di-bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  // Opsional, hanya dev: izinkan host lain (mis. 127.0.0.1) memuat skrip dev. Contoh: DEV_ORIGINS=127.0.0.1
  allowedDevOrigins: process.env.DEV_ORIGINS ? process.env.DEV_ORIGINS.split(",") : [],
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
