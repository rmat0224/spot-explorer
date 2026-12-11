import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    // 単体: *.spec.ts / 結合（実 PostGIS を Testcontainers で起動）: *.int-spec.ts
    include: ['src/**/*.spec.ts', 'test/**/*.int-spec.ts'],
    // コンテナの起動を待つため、結合テストのフックは長めに取る
    hookTimeout: 120_000,
  },
});
