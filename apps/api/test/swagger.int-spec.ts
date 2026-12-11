import request from 'supertest';
import { startTestApp, type TestApp } from './support/app.ts';

describe('Swagger UI', () => {
  describe('開発環境（SWAGGER_ENABLED=true）', () => {
    let t: TestApp;
    beforeAll(async () => {
      t = await startTestApp({ env: { SWAGGER_ENABLED: 'true' } });
    });
    afterAll(async () => {
      await t?.close();
    });

    it('/api/docs で Swagger UI が開ける', async () => {
      const res = await request(t.app.getHttpServer()).get('/api/docs');

      expect(res.status).toBe(200);
      expect(res.text).toContain('swagger');
    });

    it('OpenAPI にエラーレスポンスの形式と検索 API が含まれる', async () => {
      const res = await request(t.app.getHttpServer()).get('/api/docs-json');

      expect(Object.keys(res.body.components.schemas)).toEqual(expect.arrayContaining(['ErrorResponse', 'SearchSpotsResponse']));
      expect(res.body.paths['/spots']).toBeDefined();
    });
  });

  describe('本番設定（SWAGGER_ENABLED が true 以外）', () => {
    let t: TestApp;
    beforeAll(async () => {
      t = await startTestApp({ env: { SWAGGER_ENABLED: 'false' } });
    });
    afterAll(async () => {
      await t?.close();
    });

    it('/api/docs は 404 になる', async () => {
      const res = await request(t.app.getHttpServer()).get('/api/docs');

      expect(res.status).toBe(404);
    });
  });
});
