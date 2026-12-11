import { locate } from "./geolocation";

const geolocationReturning = (
  outcome: { coords: { latitude: number; longitude: number } } | { code: number },
): Geolocation =>
  ({
    getCurrentPosition: vi.fn((success: PositionCallback, failure?: PositionErrorCallback | null) => {
      if ("coords" in outcome) success(outcome as GeolocationPosition);
      else failure?.({ code: outcome.code, message: "", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
    }),
  }) as unknown as Geolocation;

describe("locate（現在地を取得する）", () => {
  it("取得した位置を緯度・経度で返す", async () => {
    const geolocation = geolocationReturning({ coords: { latitude: 35.68, longitude: 139.76 } });

    await expect(locate(geolocation)).resolves.toEqual({ lat: 35.68, lng: 139.76 });
  });

  it.each([
    [1, "GEO_PERMISSION_DENIED"],
    [2, "GEO_POSITION_UNAVAILABLE"],
    [3, "GEO_TIMEOUT"],
  ])("失敗の理由（code=%s）を %s として返す", async (code, expected) => {
    await expect(locate(geolocationReturning({ code }))).rejects.toMatchObject({ code: expected });
  });

  it("位置情報に対応していない環境では GEO_UNSUPPORTED", async () => {
    await expect(locate(undefined)).rejects.toMatchObject({ code: "GEO_UNSUPPORTED" });
  });
});
