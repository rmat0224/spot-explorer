import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker で動かすため、必要なファイルだけを .next/standalone にまとめる
  output: "standalone",
  // pnpm のモノレポでは依存がリポジトリ直下にあるため、トレースの起点を直下にする
  outputFileTracingRoot: path.join(import.meta.dirname, "../../"),
  cacheComponents: true,
  partialPrefetching: true,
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
