import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { startTestApp, type TestApp } from './support/app.ts';
import { replaceSpots, type SpotSeed } from './support/spots.ts';

// 東京駅。緯度 1 度 ≒ 111.2 km（球体）
const CENTER = { lat: 35.681236, lng: 139.767125 };
const north = (km: number): { lat: number; lng: number } => ({ lat: CENTER.lat + km / 111.195, lng: CENTER.lng });

type DistanceFixture = {
  cases: {
    label: string;
    center: { lat: number; lng: number };
    radiusMeters: number;
    point: { lat: number; lng: number };
    inside: boolean;
  }[];
};
const fixture = JSON.parse(
  readFileSync(join(import.meta.dirname, '../../../fixtures/distance-cases.json'), 'utf-8'),
) as DistanceFixture;

describe('GET /spots', () => {
  let t: TestApp;
  let db: DataSource;

  const search = (query: Record<string, string | number>) =>
    request(t.app.getHttpServer()).get('/spots').query(query);

  beforeAll(async () => {
    t = await startTestApp();
    db = t.app.get(DataSource);
  });

  afterAll(async () => {
    await t?.close();
  });

  describe('検索', () => {
    it('中心と半径を指定すると、円内のスポットだけを返す', async () => {
      await replaceSpots(db, [
        { name: '中心', ...CENTER },
        { name: '5km', ...north(5) },
        { name: '15km', ...north(15) },
      ]);

      const res = await search({ ...CENTER, radiusKm: 10 });

      expect(res.status).toBe(200);
      expect(res.body.items.map((s: { name: string }) => s.name)).toEqual(['中心', '5km']);
    });

    it('結果は距離の近い順で、各スポットに中心からの距離（メートル）と座標が付く', async () => {
      await replaceSpots(db, [
        { name: '8km', ...north(8) },
        { name: '2km', ...north(2) },
      ]);

      const res = await search({ ...CENTER, radiusKm: 10 });

      expect(res.body.items).toMatchObject([
        { name: '2km', lat: expect.closeTo(north(2).lat, 6), lng: expect.closeTo(CENTER.lng, 6) },
        { name: '8km' },
      ]);
      expect(res.body.items[0].distanceMeters).toBeCloseTo(2_000, -1);
      expect(res.body.items[1].distanceMeters).toBeCloseTo(8_000, -1);
      expect(res.body.items[0]).toEqual(
        expect.objectContaining({ id: expect.any(String), category: 'カテゴリ', address: '住所' }),
      );
    });

    it('円内が 0 件なら空配列と truncated: false を返す', async () => {
      await replaceSpots(db, [{ name: '15km', ...north(15) }]);

      const res = await search({ ...CENTER, radiusKm: 10 });

      expect(res.body).toEqual({ items: [], truncated: false });
    });

    it('円内がちょうど 100 件なら 100 件と truncated: false を返す', async () => {
      await replaceSpots(db, seeds(100));

      const res = await search({ ...CENTER, radiusKm: 10 });

      expect(res.body.items).toHaveLength(100);
      expect(res.body.truncated).toBe(false);
    });

    it('円内が 101 件以上なら、近い順に 100 件と truncated: true を返す', async () => {
      await replaceSpots(db, seeds(101));

      const res = await search({ ...CENTER, radiusKm: 10 });

      expect(res.body.items).toHaveLength(100);
      expect(res.body.truncated).toBe(true);
      expect(res.body.items.at(-1).name).toBe('99');
    });

    it('住所が空のスポットは住所 null で返す', async () => {
      await replaceSpots(db, [{ name: '住所なし', ...CENTER, address: null }]);

      const res = await search({ ...CENTER, radiusKm: 1 });

      expect(res.body.items[0].address).toBeNull();
    });

    it.each([...new Set(fixture.cases.map((c) => `${c.center.lat},${c.center.lng},${c.radiusMeters}`))])(
      '共有フィクスチャ: 境界 ±0.5 m の地点の内外判定が、球体モデルの計算と一致する（%s）',
      async (key) => {
        const cases = fixture.cases.filter((c) => `${c.center.lat},${c.center.lng},${c.radiusMeters}` === key);
        const first = cases[0]!;
        await replaceSpots(
          db,
          cases.map((c) => ({ name: c.label, ...c.point })),
        );

        const res = await search({ ...first.center, radiusKm: first.radiusMeters / 1000 });

        const found = new Set(res.body.items.map((s: { name: string }) => s.name));
        expect(cases.filter((c) => found.has(c.label) !== c.inside).map((c) => c.label)).toEqual([]);
      },
    );
  });

  describe('入力の検証とエラー形式', () => {
    it.each([
      ['緯度がない', { lng: CENTER.lng, radiusKm: 10 }],
      ['半径がない', { ...CENTER }],
      ['緯度が数値でない', { lat: 'abc', lng: CENTER.lng, radiusKm: 10 }],
      ['緯度が範囲外', { lat: 91, lng: CENTER.lng, radiusKm: 10 }],
      ['経度が範囲外', { lat: CENTER.lat, lng: 181, radiusKm: 10 }],
      ['半径が 1 km 未満', { ...CENTER, radiusKm: 0.9 }],
      ['半径が 300 km 超', { ...CENTER, radiusKm: 300.1 }],
      // 空文字や数字でない文字列が 0 などに変換されて通らないこと
      ['緯度が空文字', { lat: '', lng: CENTER.lng, radiusKm: 10 }],
      ['経度が空白', { lat: CENTER.lat, lng: ' ', radiusKm: 10 }],
      ['半径が空文字', { ...CENTER, radiusKm: '' }],
      ['緯度が 16 進数', { lat: '0x10', lng: CENTER.lng, radiusKm: 10 }],
      ['半径が指数表記', { ...CENTER, radiusKm: '1e1' }],
    ])('%s場合は 400 と VALIDATION_FAILED', async (_label, query) => {
      const res = await search(query as Record<string, string | number>);

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ code: 'VALIDATION_FAILED', message: expect.any(String), referenceId: expect.any(String) });
    });

    it.each([1, 300])('半径の境界値 %s km は有効', async (radiusKm) => {
      const res = await search({ ...CENTER, radiusKm });

      expect(res.status).toBe(200);
    });
  });
});

/** 中心から北へ 10 m 間隔で count 件のスポット（名前は 0, 1, 2, ...） */
const seeds = (count: number): SpotSeed[] =>
  Array.from({ length: count }, (_, i) => ({ name: String(i), ...north(i * 0.01) }));
