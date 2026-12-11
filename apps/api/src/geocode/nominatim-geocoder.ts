import { formatJapaneseAddress, type NominatimAddress } from './format-address.ts';
import { type ReverseGeocoder, UpstreamTimeoutError, UpstreamUnavailableError } from './reverse-geocoder.ts';

type Options = { baseUrl: string; userAgent?: string; timeoutMs: number };

/**
 * Nominatim（OpenStreetMap）による逆ジオコーディング。
 * 利用方針: 1 秒 1 回まで、識別可能な User-Agent を付ける、結果をキャッシュする。
 */
export class NominatimGeocoder implements ReverseGeocoder {
  readonly id = 'nominatim';
  readonly minIntervalMs = 1_000;
  readonly cacheTtlMs = 30 * 24 * 60 * 60 * 1_000; // 30 日（OSM のデータは ODbL で、キャッシュの制限はない）

  constructor(private readonly options: Options) {}

  async reverse({ lat, lng, language }: { lat: number; lng: number; language: string }): Promise<string | null> {
    const url = new URL('/reverse', this.options.baseUrl);
    url.search = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lng),
      'accept-language': language,
      addressdetails: '1',
      zoom: '18',
    }).toString();

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { 'User-Agent': this.options.userAgent || 'spot-explorer' },
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new UpstreamTimeoutError('Nominatim が時間内に応答しませんでした');
      }
      throw new UpstreamUnavailableError(`Nominatim に接続できません: ${String(error)}`);
    }
    if (!response.ok) {
      throw new UpstreamUnavailableError(`Nominatim がエラーを返しました: ${response.status}`);
    }

    const body = (await response.json()) as { address?: NominatimAddress; error?: string };
    // 沖合などは { "error": "Unable to geocode" } が返る。住所なしとして扱う
    return body.address ? formatJapaneseAddress(body.address) : null;
  }
}
