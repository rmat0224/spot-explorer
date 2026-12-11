import type { LatLng } from "./geo";

const DECIMALS = 4; // 約 10 m（ADR-0005）

/**
 * 座標を小数第 4 位で丸める。API（apps/api/src/geocode/coordinate-key.ts）と同じ丸め方。
 * 符号によらず絶対値で四捨五入し、浮動小数点の誤差を避けるため指数表記で桁をずらす。
 */
export const roundCoordinate = (value: number): number => {
  const shifted = Math.round(Number(`${Math.abs(value)}e${DECIMALS}`));
  return Math.sign(value) * Number(`${shifted}e-${DECIMALS}`);
};

/** フロントのキャッシュのキー（丸めた座標） */
export const coordinateKey = ({ lat, lng }: LatLng): string =>
  `${roundCoordinate(lat).toFixed(DECIMALS)},${roundCoordinate(lng).toFixed(DECIMALS)}`;
