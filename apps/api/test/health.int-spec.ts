import request from 'supertest';
import { startTestApp, type TestApp } from './support/app.ts';

describe('GET /health', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await startTestApp();
  });

  afterAll(async () => {
    await t?.close();
  });

  it('DB に接続できていれば 200 と状態を返す', async () => {
    const res = await request(t.app.getHttpServer()).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'ok' });
  });
});
