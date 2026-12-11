import { defineConfig, devices } from "@playwright/test";

/**
 * E2E（ADR-0006: 主要な流れの 2 シナリオと、ダークモードの表示の確認）。docker compose で起動したアプリに対して実行する。
 * 逆ジオコーディングは外部に依存しないテスト用の取得元（GEOCODER=fixed）を前提とする。
 *
 * 手元の環境に合わせて、次の環境変数で上書きできる（CI では不要）。
 * - E2E_BASE_URL: 画面の URL（既定は http://localhost:3000）
 * - E2E_CHROMIUM_PATH: 使う Chromium の実行ファイル
 * - E2E_PROXY: ブラウザが使うプロキシ（地図タイルの取得用）
 */
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "off",
    launchOptions: process.env.E2E_CHROMIUM_PATH ? { executablePath: process.env.E2E_CHROMIUM_PATH } : {},
    proxy: process.env.E2E_PROXY ? { server: process.env.E2E_PROXY, bypass: "localhost,127.0.0.1" } : undefined,
  },
  projects: [
    { name: "PC", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "スマートフォン", use: { ...devices["Pixel 7"] } },
  ],
});
