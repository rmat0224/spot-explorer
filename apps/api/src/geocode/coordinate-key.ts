const DECIMALS = 4; // 約 10 m（ADR-0005）

/**
 * 座標を小数第 4 位で丸める。符号によらず絶対値で四捨五入する。
 * 浮動小数点の誤差を避けるため、指数表記の文字列で桁をずらしてから丸める（1.00005 → 1.0001）。
 */
export const roundCoordinate = (value: number): number => {
  const shifted = Math.round(Number(`${Math.abs(value)}e${DECIMALS}`));
  return Math.sign(value) * Number(`${shifted}e-${DECIMALS}`);
};

export type CacheKeyInput = { provider: string; lat: number; lng: number; language: string };

/** キャッシュのキー: 取得元 + 丸めた座標 + 言語（取得元・言語の混在を防ぐ） */
export const cacheKey = ({ provider, lat, lng, language }: CacheKeyInput): string =>
  `${provider}:${roundCoordinate(lat).toFixed(DECIMALS)},${roundCoordinate(lng).toFixed(DECIMALS)}:${language}`;
