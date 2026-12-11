import { readFileSync } from "node:fs";
import { join } from "node:path";
import { distanceMeters, isInsideCircle } from "./geo";

type DistanceFixture = {
  cases: {
    label: string;
    center: { lat: number; lng: number };
    radiusMeters: number;
    point: { lat: number; lng: number };
    inside: boolean;
  }[];
};
// バック（PostGIS）のテストと同じ共有フィクスチャ（ADR-0004）
const fixture = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../../fixtures/distance-cases.json"), "utf-8"),
) as DistanceFixture;

describe("distanceMeters", () => {
  it("東京タワーは東京駅から約 3.2 km", () => {
    const meters = distanceMeters({ lat: 35.681236, lng: 139.767125 }, { lat: 35.658581, lng: 139.745433 });

    expect(meters).toBeGreaterThan(3_100);
    expect(meters).toBeLessThan(3_300);
  });
});

describe("isInsideCircle（共有フィクスチャ: 境界 ±0.5 m の内外判定が PostGIS と一致する）", () => {
  it.each(fixture.cases.map((c) => [c.label, c] as const))("%s", (_label, c) => {
    expect(isInsideCircle({ center: c.center, radiusKm: c.radiusMeters / 1000 }, c.point)).toBe(c.inside);
  });
});
