import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker で動かすため、必要なファイルだけを .next/standalone にまとめる
  output: "standalone",
  // pnpm のモノレポでは依存がリポジトリ直下にあるため、トレースの起点を直下にする
  outputFileTracingRoot: path.join(import.meta.dirname, "../../"),
  // 開発サーバー（next dev）を、同じネットワークのスマートフォンから開けるようにする（README の「スマートフォンで確認する」）。
  // Next.js は localhost 以外からの開発用のリソース（ホットリロードなど）を既定で拒否するため、
  // プライベートアドレス（家庭・社内のネットワーク、iPhone のテザリングの 172.20.10.x）と、Mac のホスト名（*.local）を許可する。
  // ワイルドカードは 1 ラベル単位のため、172.16.0.0/12 は 172.*.*.* で代用する。本番のビルドには影響しない
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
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
