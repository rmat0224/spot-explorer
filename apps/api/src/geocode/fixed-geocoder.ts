import type { ReverseGeocoder } from './reverse-geocoder.ts';

/**
 * 外部サービスに依存しない取得元（E2E 用。ADR-0006）。GEOCODER=fixed で使う。
 * 座標から決まる固定の住所を返す。
 */
export class FixedGeocoder implements ReverseGeocoder {
  readonly id = 'fixed';
  readonly minIntervalMs = 0;
  readonly cacheTtlMs = 60_000;

  async reverse({ lat, lng }: { lat: number; lng: number }): Promise<string | null> {
    return `テスト住所（${lat.toFixed(4)}, ${lng.toFixed(4)}）`;
  }
}
