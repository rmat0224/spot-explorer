import type { SpotResult } from "./api/types";
import { canReuse, reuseResult, type SearchResult } from "./search-reuse";

const TOKYO = { lat: 35.681236, lng: 139.767125 };
// 緯度 1 度 ≒ 111.195 km（球体）
const north = (km: number) => ({ lat: TOKYO.lat + km / 111.195, lng: TOKYO.lng });

const spot = (name: string, at: { lat: number; lng: number }): SpotResult => ({
  id: name,
  name,
  category: "カテゴリ",
  address: null,
  ...at,
  distanceMeters: 0,
});

const previous = (over: Partial<SearchResult> = {}): SearchResult => ({
  circle: { center: TOKYO, radiusKm: 10 },
  items: [spot("1km", north(1)), spot("4km", north(4)), spot("8km", north(8))],
  truncated: false,
  ...over,
});

describe("canReuse（前回の結果を再利用できるか）", () => {
  it("新しい円が前回の円の内側にあれば再利用できる", () => {
    expect(canReuse(previous(), { center: north(2), radiusKm: 5 })).toBe(true);
  });

  it("同じ中心・同じ半径なら再利用できる", () => {
    expect(canReuse(previous(), { center: TOKYO, radiusKm: 10 })).toBe(true);
  });

  it("一部でもはみ出せば再利用できない", () => {
    expect(canReuse(previous(), { center: north(6), radiusKm: 5 })).toBe(false);
    expect(canReuse(previous(), { center: TOKYO, radiusKm: 11 })).toBe(false);
  });

  it("前回が上限で打ち切られていれば（truncated）、内側でも再利用できない", () => {
    expect(canReuse(previous({ truncated: true }), { center: TOKYO, radiusKm: 1 })).toBe(false);
  });

  it("前回の結果がなければ再利用できない", () => {
    expect(canReuse(undefined, { center: TOKYO, radiusKm: 1 })).toBe(false);
  });
});

describe("reuseResult", () => {
  it("新しい円内のスポットだけを、新しい中心からの距離の近い順で返す", () => {
    const result = reuseResult(previous(), { center: north(4), radiusKm: 5 });

    expect(result.items.map((s) => s.name)).toEqual(["4km", "1km", "8km"]);
    expect(result.items[0]!.distanceMeters).toBeCloseTo(0, -1);
    expect(result.items[1]!.distanceMeters).toBeCloseTo(3_000, -1);
    expect(result.circle).toEqual({ center: north(4), radiusKm: 5 });
    expect(result.truncated).toBe(false);
  });

  it("円の外のスポットは除く", () => {
    const result = reuseResult(previous(), { center: TOKYO, radiusKm: 2 });

    expect(result.items.map((s) => s.name)).toEqual(["1km"]);
  });
});
