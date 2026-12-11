import { Logger } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  REVERSE_GEOCODER,
  type ReverseGeocoder,
  UpstreamTimeoutError,
  UpstreamUnavailableError,
} from '../src/geocode/reverse-geocoder.ts';
import { startTestApp, type TestApp } from './support/app.ts';

const fakeGeocoder = (minIntervalMs: number) => {
  const reverse = vi.fn<ReverseGeocoder['reverse']>();
  const geocoder: ReverseGeocoder = { id: 'fake', minIntervalMs, cacheTtlMs: 60_000, reverse };
  return { geocoder, reverse };
};

describe('GET /geocode/reverse', () => {
  // 呼び出し間隔の制御に左右されないよう、十分に長い間隔にしておく
  // （キャッシュに当たれば制御の対象にならないことも、これで確かめる）
  const { geocoder, reverse } = fakeGeocoder(60_000);
  let t: TestApp;

  const get = (query: Record<string, number | string>) =>
    request(t.app.getHttpServer()).get('/geocode/reverse').query(query);

  beforeAll(async () => {
    t = await startTestApp({ overrides: [{ token: REVERSE_GEOCODER, useValue: geocoder }] });
  });
  afterAll(async () => {
    await t?.close();
  });
  beforeEach(() => {
    reverse.mockReset();
  });

  it('住所と、丸めた座標を返す', async () => {
    reverse.mockResolvedValueOnce('東京都千代田区丸の内一丁目');

    const res = await get({ lat: 35.681236, lng: 139.767125 });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ address: '東京都千代田区丸の内一丁目', lat: 35.6812, lng: 139.7671 });
    expect(reverse).toHaveBeenCalledWith({ lat: 35.6812, lng: 139.7671, language: 'ja' });
  });

  it.each([
    ['緯度が範囲外', { lat: 91, lng: 139 }],
    ['緯度が空文字', { lat: '', lng: 139 }],
    ['経度が 16 進数', { lat: 35, lng: '0x10' }],
  ])('入力の検証は検索 API と同じ形式で VALIDATION_FAILED（%s）', async (_label, query) => {
    const res = await get(query);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });
});

describe('GET /geocode/reverse（取得元の結果とエラー）', () => {
  // 呼び出し間隔の制御を受けないよう、間隔 0 の取得元を使う
  const { geocoder, reverse } = fakeGeocoder(0);
  let t: TestApp;
  const get = (lat: number) => request(t.app.getHttpServer()).get('/geocode/reverse').query({ lat, lng: 139 });

  beforeAll(async () => {
    t = await startTestApp({ overrides: [{ token: REVERSE_GEOCODER, useValue: geocoder }] });
  });
  afterAll(async () => {
    await t?.close();
  });
  beforeEach(() => {
    reverse.mockReset();
  });

  it('住所がない地点は 200 で住所 null を返し、その結果もキャッシュする', async () => {
    reverse.mockResolvedValue(null);

    const first = await get(30);
    const second = await get(30);

    expect(first.status).toBe(200);
    expect(first.body.address).toBeNull();
    expect(second.body.address).toBeNull();
    expect(reverse).toHaveBeenCalledTimes(1);
  });

  it('キャッシュの保持期間を過ぎた結果は使わない', async () => {
    reverse.mockResolvedValueOnce('古い住所').mockResolvedValueOnce('新しい住所');
    await get(33);
    await t.app.get(DataSource).query("UPDATE geocode_cache SET expires_at = now() - interval '1 second'");

    const res = await get(33);

    expect(res.body.address).toBe('新しい住所');
    expect(reverse).toHaveBeenCalledTimes(2);
  });

  it('キャッシュに書き込むときに、期限切れの行を削除する（テーブルが増え続けない）', async () => {
    const db = t.app.get(DataSource);
    await db.query(
      "INSERT INTO geocode_cache (key, address, expires_at) VALUES ('old', '古い住所', now() - interval '1 day')",
    );
    reverse.mockResolvedValueOnce('住所');

    await get(34);

    expect(await db.query("SELECT key FROM geocode_cache WHERE key = 'old'")).toEqual([]);
  });

  it('取得元のエラーは 502 と GEOCODE_UPSTREAM_UNAVAILABLE。エラーはキャッシュしない', async () => {
    reverse.mockRejectedValueOnce(new UpstreamUnavailableError('down')).mockResolvedValueOnce('住所');

    const first = await get(31);
    const second = await get(31);

    expect(first.status).toBe(502);
    expect(first.body).toMatchObject({ code: 'GEOCODE_UPSTREAM_UNAVAILABLE', referenceId: expect.any(String) });
    expect(second.body.address).toBe('住所');
    expect(reverse).toHaveBeenCalledTimes(2);
  });

  it('取得元の時間切れは 504 と GEOCODE_UPSTREAM_TIMEOUT', async () => {
    reverse.mockRejectedValueOnce(new UpstreamTimeoutError('slow'));

    const res = await get(32);

    expect(res.status).toBe(504);
    expect(res.body.code).toBe('GEOCODE_UPSTREAM_TIMEOUT');
  });
});

describe('GET /geocode/reverse（呼び出し間隔の制御）', () => {
  const { geocoder, reverse } = fakeGeocoder(1_000);
  let t: TestApp;
  const get = (lat: number) => request(t.app.getHttpServer()).get('/geocode/reverse').query({ lat, lng: 139 });

  beforeAll(async () => {
    t = await startTestApp({ overrides: [{ token: REVERSE_GEOCODER, useValue: geocoder }] });
  });
  afterAll(async () => {
    await t?.close();
  });

  it('別の利用者（x-client-id）のリクエストは置き換えず、どちらにも住所を返す', async () => {
    reverse.mockImplementation(async ({ lat }) => `住所${lat}`);
    await get(50); // 呼び出し間隔の計測を始める
    const as = (clientId: string, lat: number) =>
      request(t.app.getHttpServer()).get('/geocode/reverse').set('x-client-id', clientId).query({ lat, lng: 139 });

    const [a, b] = await Promise.all([as('client-a', 51), as('client-b', 52)]);

    expect([a.status, b.status]).toEqual([200, 200]);
    expect([a.body.address, b.body.address]).toEqual(['住所51', '住所52']);
  });

  it('待機中に新しいリクエストが来ると、待機していた方は 409 と GEOCODE_SUPERSEDED になる', async () => {
    reverse.mockImplementation(async ({ lat }) => `住所${lat}`);
    await get(40); // 呼び出し間隔の計測を始める

    const [second, third] = await Promise.all([get(41), new Promise((r) => setTimeout(r, 100)).then(() => get(42))]);

    expect(second.status).toBe(409);
    expect(second.body.code).toBe('GEOCODE_SUPERSEDED');
    expect(third.status).toBe(200);
    expect(third.body.address).toBe('住所42');
  });
});

describe('GET /geocode/reverse（キャッシュは呼び出し間隔の制御の対象にならない）', () => {
  // 専用のアプリで、間隔を 60 秒にする（他のテストの呼び出しに影響されない）
  const { geocoder, reverse } = fakeGeocoder(60_000);
  let t: TestApp;
  const get = (lat: number, lng: number) => request(t.app.getHttpServer()).get('/geocode/reverse').query({ lat, lng });

  beforeAll(async () => {
    t = await startTestApp({ overrides: [{ token: REVERSE_GEOCODER, useValue: geocoder }] });
  });
  afterAll(async () => {
    await t?.close();
  });

  it('直前に取得元を呼んでいても、キャッシュに当たれば待たずに返し、取得元を呼ばない', async () => {
    reverse.mockResolvedValueOnce('東京都千代田区丸の内一丁目').mockResolvedValueOnce('大阪府大阪市北区梅田三丁目');
    await get(34.7025, 135.4959); // キャッシュを埋める（1 回目の取得はすぐに送られる）
    reverse.mockClear();

    // 取得元を呼ぶと 60 秒待たされてタイムアウトするため、待たずに返れば制御の対象外と分かる
    const res = await get(34.70251, 135.49594);

    expect(res.body.address).toBe('東京都千代田区丸の内一丁目');
    expect(reverse).not.toHaveBeenCalled();
  });
});

describe('GET /geocode/reverse（待機中に利用者が離れたリクエスト）', () => {
  // 専用のアプリで、間隔を 1 秒にする
  const { geocoder, reverse } = fakeGeocoder(1_000);
  let t: TestApp;
  const get = (lat: number) => request(t.app.getHttpServer()).get('/geocode/reverse').query({ lat, lng: 139 });

  beforeAll(async () => {
    t = await startTestApp({ overrides: [{ token: REVERSE_GEOCODER, useValue: geocoder }] });
  });
  afterAll(async () => {
    await t?.close();
  });

  it('待機中に接続が切れたリクエストは、取得元に送らない（誰も待っていない呼び出しで間隔の枠を使わない）', async () => {
    reverse.mockImplementation(async ({ lat }) => `住所${lat}`);
    await get(60); // 呼び出し間隔の計測を始める
    reverse.mockClear();

    // 待機中（1 秒待ち）に、利用者が接続を切る（中継の時間切れ・タブを閉じた等）
    await expect(get(61).timeout(200)).rejects.toThrow();
    // 待機していたら送られていた時刻を過ぎるまで待つ
    await new Promise((resolve) => setTimeout(resolve, 1_300));

    expect(reverse).not.toHaveBeenCalled();
  });

  it('利用者の中断は障害ではないため、ログに出さない（Web の中継と同じ扱い）', async () => {
    reverse.mockImplementation(async ({ lat }) => `住所${lat}`);
    await get(70); // 呼び出し間隔の計測を始める
    const warn = vi.spyOn(Logger.prototype, 'warn');
    const error = vi.spyOn(Logger.prototype, 'error');

    await expect(get(71).timeout(200)).rejects.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect([...warn.mock.calls, ...error.mock.calls].map(([message]) => String(message))).not.toContainEqual(
      expect.stringContaining('/geocode/reverse'),
    );
    warn.mockRestore();
    error.mockRestore();
  });
});
