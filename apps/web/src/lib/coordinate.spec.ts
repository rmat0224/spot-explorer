import { coordinateKey, roundCoordinate } from "./coordinate";

// API（apps/api/src/geocode/coordinate-key.ts）と同じ丸め方であること
describe("roundCoordinate", () => {
  it("小数第 4 位で、符号によらず絶対値で四捨五入する", () => {
    expect(roundCoordinate(35.681236)).toBe(35.6812);
    expect(roundCoordinate(-35.12345)).toBe(-35.1235);
    expect(roundCoordinate(1.00005)).toBe(1.0001);
  });
});

describe("coordinateKey", () => {
  it("丸めた結果が同じ座標は、同じキーになる", () => {
    expect(coordinateKey({ lat: 35.68121, lng: 139.76711 })).toBe(coordinateKey({ lat: 35.68124, lng: 139.76714 }));
  });
});
