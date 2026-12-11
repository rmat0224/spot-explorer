import type { LatLng } from "./geo";

export type GeolocationErrorCode = "GEO_PERMISSION_DENIED" | "GEO_POSITION_UNAVAILABLE" | "GEO_TIMEOUT" | "GEO_UNSUPPORTED";

const CODES: Record<number, GeolocationErrorCode> = {
  1: "GEO_PERMISSION_DENIED",
  2: "GEO_POSITION_UNAVAILABLE",
  3: "GEO_TIMEOUT",
};

const failure = (code: GeolocationErrorCode) => Object.assign(new Error(code), { code });

/**
 * 現在地を取得する（ボタンを押したときだけ呼ぶ。ADR-0004）。
 * 失敗の理由は { code } を持つ例外にする。位置情報は HTTPS（または localhost）でのみ使える。
 */
export const locate = (geolocation: Geolocation | undefined, timeoutMs = 10_000): Promise<LatLng> =>
  new Promise((resolve, reject) => {
    if (!geolocation) {
      reject(failure("GEO_UNSUPPORTED"));
      return;
    }
    geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      (error) => reject(failure(CODES[error.code] ?? "GEO_POSITION_UNAVAILABLE")),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
