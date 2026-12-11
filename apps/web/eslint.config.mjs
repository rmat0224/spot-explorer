import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // ADR-0006: 型の定義は type を基本とする
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // openapi-typescript で生成した型（手で編集しない）
    "src/lib/api/schema.d.ts",
    // ビルド時にコピーする MapLibre のワーカー（圧縮済みのライブラリ）
    "public/maplibre/**",
  ]),
]);

export default eslintConfig;
