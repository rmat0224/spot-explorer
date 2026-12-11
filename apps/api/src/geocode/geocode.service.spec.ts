import { HttpStatus, Logger } from '@nestjs/common';
import { ErrorCode } from '../errors/error-codes.ts';
import type { GeocodeCache } from './geocode-cache.ts';
import { GeocodeService } from './geocode.service.ts';
import type { ReverseGeocoder } from './reverse-geocoder.ts';

describe('GeocodeService', () => {
  const geocoder: ReverseGeocoder = {
    id: 'fake',
    minIntervalMs: 0,
    cacheTtlMs: 60_000,
    reverse: vi.fn(async () => '東京都千代田区丸の内一丁目'),
  };
  const cache = (set: GeocodeCache['set']): GeocodeCache => ({ get: vi.fn(async () => undefined), set });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('キャッシュへの保存に失敗しても、取得できた住所を返す（キャッシュは高速化のためのもの）', async () => {
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const service = new GeocodeService(
      geocoder,
      cache(async () => {
        throw new Error('connection terminated');
      }),
    );

    await expect(service.reverse({ lat: 35.681236, lng: 139.767125 }, 'A')).resolves.toEqual({
      address: '東京都千代田区丸の内一丁目',
      lat: 35.6812,
      lng: 139.7671,
    });
    // 失敗はログに残す（座標はログに出さない）
    expect(error).toHaveBeenCalledTimes(1);
    expect(String(error.mock.calls[0]![0])).not.toContain('35.68');
    service.onModuleDestroy();
  });

  it('利用者が中断したリクエストは 499 と REQUEST_FAILED。文言は REQUEST_FAILED の固定の文言（docs/error-codes.md）', async () => {
    const service = new GeocodeService(geocoder, cache(async () => undefined));
    const controller = new AbortController();
    controller.abort();

    await expect(service.reverse({ lat: 35.68, lng: 139.76 }, 'A', controller.signal)).rejects.toMatchObject({
      status: 499 as HttpStatus,
      code: ErrorCode.REQUEST_FAILED,
      message: 'リクエストを処理できませんでした',
    });
    service.onModuleDestroy();
  });
});
