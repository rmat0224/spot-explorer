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
    // 接続先のパス（自前の Nominatim を /nominatim などに置いた場合）を保つため、相対パスで解決する
    const url = new URL('reverse', this.options.baseUrl.endsWith('/') ? this.options.baseUrl : `${this.options.baseUrl}/`);
    url.search = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lng),
      'accept-language': language,
      addressdetails: '1',
      zoom: '18',
    }).toString();

    let body: { address?: NominatimAddress; error?: string };
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': this.options.userAgent || 'spot-explorer' },
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
      if (!response.ok) {
        throw new UpstreamUnavailableError(`Nominatim がエラーを返しました: ${response.status}`);
      }
      // 本文の読み込み中の時間切れ・接続のリセット・JSON でない本文も、取得元の問題として扱う
      body = (await response.json()) as { address?: NominatimAddress; error?: string };
    } catch (error) {
      if (error instanceof UpstreamUnavailableError) throw error;
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new UpstreamTimeoutError('Nominatim が時間内に応答しませんでした');
      }
      throw new UpstreamUnavailableError(`Nominatim から応答を得られません: ${String(error)}`);
    }

    if (body.address) return formatJapaneseAddress(body.address);
    // 沖合などは { "error": "Unable to geocode" } が返る。これだけを住所なしとして扱う（30 日キャッシュされるため）
    if (body.error === 'Unable to geocode') return null;
    throw new UpstreamUnavailableError(`Nominatim の応答が想定と異なります: ${JSON.stringify(body).slice(0, 200)}`);
  }
}
