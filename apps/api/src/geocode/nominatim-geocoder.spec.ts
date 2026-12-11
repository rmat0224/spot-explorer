import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NominatimGeocoder } from './nominatim-geocoder.ts';
import { UpstreamTimeoutError, UpstreamUnavailableError } from './reverse-geocoder.ts';

const body = (name: string): string =>
  readFileSync(join(import.meta.dirname, `../../test/fixtures/nominatim/${name}.json`), 'utf-8');

describe('NominatimGeocoder', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const geocoder = (userAgent?: string) =>
    new NominatimGeocoder({ baseUrl: 'https://nominatim.example', userAgent, timeoutMs: 5_000 });

  it('User-Agent に設定値を付け、言語・座標を指定して問い合わせる', async () => {
    fetchMock.mockResolvedValue(new Response(body('tokyo-station')));

    await geocoder('spot-explorer (contact)').reverse({ lat: 35.6812, lng: 139.7671, language: 'ja' });

    const [url, init] = fetchMock.mock.calls[0]!;
    const params = new URL(String(url)).searchParams;
    expect(params.get('lat')).toBe('35.6812');
    expect(params.get('lon')).toBe('139.7671');
    expect(params.get('accept-language')).toBe('ja');
    expect(new Headers(init?.headers).get('user-agent')).toBe('spot-explorer (contact)');
  });

  it.each([
    ['https://nominatim.example', '/reverse'],
    ['https://geo.example/nominatim', '/nominatim/reverse'],
    ['https://geo.example/nominatim/', '/nominatim/reverse'],
  ])('接続先のパスを保ったまま /reverse を問い合わせる（%s）', async (baseUrl, pathname) => {
    fetchMock.mockResolvedValue(new Response(body('tokyo-station')));

    await new NominatimGeocoder({ baseUrl, timeoutMs: 5_000 }).reverse({ lat: 35.6812, lng: 139.7671, language: 'ja' });

    expect(new URL(String(fetchMock.mock.calls[0]![0])).pathname).toBe(pathname);
  });

  it('User-Agent が未設定ならアプリ名のみを付ける', async () => {
    fetchMock.mockResolvedValue(new Response(body('tokyo-station')));

    await geocoder().reverse({ lat: 35.6812, lng: 139.7671, language: 'ja' });

    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get('user-agent')).toBe('spot-explorer');
  });

  it('応答を表示用の住所に変換する', async () => {
    fetchMock.mockResolvedValue(new Response(body('kyoto-station')));

    await expect(geocoder().reverse({ lat: 34.9858, lng: 135.7588, language: 'ja' })).resolves.toBe(
      '京都府京都市下京区東塩小路町',
    );
  });

  it('住所がない地点（Unable to geocode）は null', async () => {
    fetchMock.mockResolvedValue(new Response(body('offshore')));

    await expect(geocoder().reverse({ lat: 30, lng: 145, language: 'ja' })).resolves.toBeNull();
  });

  it('Unable to geocode 以外のエラーの本文は、住所なしではなく UpstreamUnavailableError（30 日キャッシュしない）', async () => {
    fetchMock.mockResolvedValue(Response.json({ error: 'Internal error' }));

    await expect(geocoder().reverse({ lat: 35, lng: 139, language: 'ja' })).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
  });

  it('address も error もない想定外の本文は UpstreamUnavailableError', async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await expect(geocoder().reverse({ lat: 35, lng: 139, language: 'ja' })).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
  });

  it('200 で JSON でない本文（HTML など）が返ったら UpstreamUnavailableError', async () => {
    fetchMock.mockResolvedValue(new Response('<html>maintenance</html>', { status: 200 }));

    await expect(geocoder().reverse({ lat: 35, lng: 139, language: 'ja' })).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
  });

  it('本文を読んでいる間の時間切れは UpstreamTimeoutError', async () => {
    const response = new Response('{}');
    vi.spyOn(response, 'json').mockRejectedValue(new DOMException('timeout', 'TimeoutError'));
    fetchMock.mockResolvedValue(response);

    await expect(geocoder().reverse({ lat: 35, lng: 139, language: 'ja' })).rejects.toBeInstanceOf(
      UpstreamTimeoutError,
    );
  });

  it('取得元がエラーのステータスを返したら、本文が住所として読める JSON でも UpstreamUnavailableError', async () => {
    fetchMock.mockResolvedValue(new Response(body('kyoto-station'), { status: 503 }));

    await expect(geocoder().reverse({ lat: 35, lng: 139, language: 'ja' })).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
  });

  it('取得元がエラーを返したら UpstreamUnavailableError', async () => {
    fetchMock.mockResolvedValue(new Response('error', { status: 503 }));

    await expect(geocoder().reverse({ lat: 35, lng: 139, language: 'ja' })).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
  });

  it('接続できなければ UpstreamUnavailableError', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    await expect(geocoder().reverse({ lat: 35, lng: 139, language: 'ja' })).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
  });

  it('時間内に応答しなければ UpstreamTimeoutError', async () => {
    fetchMock.mockRejectedValue(new DOMException('timeout', 'TimeoutError'));

    await expect(geocoder().reverse({ lat: 35, lng: 139, language: 'ja' })).rejects.toBeInstanceOf(
      UpstreamTimeoutError,
    );
  });
});
