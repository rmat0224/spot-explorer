import type { LatLng } from "./geo";

const DECIMALS = 4; // 約 10 m（ADR-0005）

/**
 * 座標を小数第 4 位で丸める。API（apps/api/src/geocode/coordinate-key.ts）と同じ丸め方。
 * 符号によらず絶対値で四捨五入し、浮動小数点の誤差を避けるため指数表記で桁をずらす。
 * 0 にとても近い数は String() が指数表記（1e-7）になるため、toFixed で小数表記にしてから使う。
 */
export const roundCoordinate = (value: number): number => {
  const shifted = Math.round(Number(`${Math.abs(value).toFixed(10)}e${DECIMALS}`));
  // -0 は 0 にそろえる（キャッシュのキーを一致させる）
  return Math.sign(value) * Number(`${shifted}e-${DECIMALS}`) || 0;
};

/** フロントのキャッシュのキー（丸めた座標） */
export const coordinateKey = ({ lat, lng }: LatLng): string =>
  `${roundCoordinate(lat).toFixed(DECIMALS)},${roundCoordinate(lng).toFixed(DECIMALS)}`;
