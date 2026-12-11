const DECIMALS = 4; // 約 10 m（ADR-0005）

/**
 * 座標を小数第 4 位で丸める。符号によらず絶対値で四捨五入する。
 * 浮動小数点の誤差を避けるため、文字列の指数表記で桁をずらしてから丸める（1.00005 → 1.0001）。
 * 0 にとても近い数は String() が指数表記（1e-7）になり桁をずらせないため、toFixed で小数表記にしてから使う
 * （座標は最大 180 なので、toFixed が指数表記になる範囲には入らない）。
 */
export const roundCoordinate = (value: number): number => {
  const shifted = Math.round(Number(`${Math.abs(value).toFixed(10)}e${DECIMALS}`));
  // -0 は 0 にそろえる（キャッシュのキーを一致させる）
  return Math.sign(value) * Number(`${shifted}e-${DECIMALS}`) || 0;
};

export type CacheKeyInput = { provider: string; lat: number; lng: number; language: string };

/** キャッシュのキー: 取得元 + 丸めた座標 + 言語（取得元・言語の混在を防ぐ） */
export const cacheKey = ({ provider, lat, lng, language }: CacheKeyInput): string =>
  `${provider}:${roundCoordinate(lat).toFixed(DECIMALS)},${roundCoordinate(lng).toFixed(DECIMALS)}:${language}`;
