import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // @/* を src/* に解決する（tsconfig.json はテストのファイルを対象外にしているため、tsconfig の paths には頼らない）
  resolve: { alias: { "@": path.join(import.meta.dirname, "src") } },
  test: {
    globals: true,
    // 既定は node。DOM が必要なテストはファイル先頭で `// @vitest-environment jsdom` を指定する
    environment: "node",
    include: ["src/**/*.spec.{ts,tsx}"],
  },
});
