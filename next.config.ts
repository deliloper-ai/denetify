import type { NextConfig } from "next";

/**
 * cacheComponents kapalı: panelin neredeyse tüm ekranları kiracı + kullanıcıya özel,
 * istek anında oturum okuyor. Klasik dinamik render modeli daha sade (bkz. docs/mimari-ve-yol-haritasi.md).
 */
const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  experimental: { serverActions: { bodySizeLimit: "55mb" } },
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
