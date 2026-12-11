// 数値の書式は Intl に任せる（ADR-0007）
const meters = new Intl.NumberFormat("ja-JP", { style: "unit", unit: "meter", maximumFractionDigits: 0 });
const kilometers = new Intl.NumberFormat("ja-JP", { style: "unit", unit: "kilometer", maximumFractionDigits: 1 });

/** キロメートルの表示（検索半径など） */
export const formatKilometers = (km: number): string => kilometers.format(km);

/** 距離の表示（1 km 未満はメートル、それ以上はキロメートル） */
export const formatDistance = (distanceMeters: number): string =>
  distanceMeters < 1000 ? meters.format(distanceMeters) : kilometers.format(distanceMeters / 1000);
