import type { SpotResult } from "./api/types";
import { type Circle, distanceMeters, isInsideCircle } from "./geo";

export type { Circle } from "./geo";

export type SearchResult = { circle: Circle; items: SpotResult[]; truncated: boolean };

/**
 * 前回の結果を再利用できるか（ADR-0004）。
 * 新しい円が前回の円に内包され、かつ前回の結果が上限で打ち切られていないときだけ再利用できる。
 * 内包の判定: 中心間の距離 + 新しい半径 ≤ 前回の半径
 */
export const canReuse = (previous: SearchResult | undefined, next: Circle): previous is SearchResult => {
  if (!previous || previous.truncated) return false;
  const centers = distanceMeters(previous.circle.center, next.center);
  return centers + next.radiusKm * 1000 <= previous.circle.radiusKm * 1000;
};

/** 前回の結果から、新しい円内のスポットだけを新しい中心からの距離順で返す */
export const reuseResult = (previous: SearchResult, next: Circle): SearchResult => ({
  circle: next,
  truncated: false,
  items: previous.items
    .filter((spot) => isInsideCircle(next, spot))
    .map((spot) => ({ ...spot, distanceMeters: distanceMeters(next.center, spot) }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters || a.id.localeCompare(b.id)),
});
