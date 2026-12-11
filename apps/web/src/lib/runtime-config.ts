// 地図のスタイル（OpenFreeMap。登録・API キー不要）。ADR-0006
export const DEFAULT_MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

export type RuntimeConfig = { mapStyleUrl: string };

/**
 * 実行時の環境変数を読む（サーバー側でのみ呼ぶ）。
 * NEXT_PUBLIC_* はビルド時に埋め込まれ、イメージ作成後に変えられないため使わない（ADR-0006）。
 */
export const readRuntimeConfig = (): RuntimeConfig => ({
  mapStyleUrl: process.env.MAP_STYLE_URL || DEFAULT_MAP_STYLE_URL,
});

/** /api/* の中継先（API サーバー）。docker compose では http://api:3000、手元では API を 3001 番で起動する */
export const readApiUrl = (): string => process.env.API_URL || "http://localhost:3001";
