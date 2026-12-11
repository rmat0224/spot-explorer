import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig.json の paths（@/*）を解決する
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    // 既定は node。DOM が必要なテストはファイル先頭で `// @vitest-environment jsdom` を指定する
    environment: "node",
    include: ["src/**/*.spec.{ts,tsx}"],
  },
});
