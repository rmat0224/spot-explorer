import { Controller, ForbiddenException, Get, Logger } from '@nestjs/common';
import request from 'supertest';
import { startTestApp, type TestApp } from './support/app.ts';

@Controller('test-boom')
class BoomController {
  @Get()
  boom(): never {
    throw new Error('秘密の内部情報');
  }

  @Get('forbidden')
  forbidden(): never {
    throw new ForbiddenException('Forbidden resource');
  }
}

describe('エラーの共通形式', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await startTestApp({ controllers: [BoomController] });
  });

  afterAll(async () => {
    await t?.close();
  });

  it('想定外の例外は 500 と INTERNAL_ERROR を返し、内部の情報をレスポンスに含めない', async () => {
    const res = await request(t.app.getHttpServer()).get('/test-boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ code: 'INTERNAL_ERROR', message: expect.any(String), referenceId: expect.any(String) });
    expect(JSON.stringify(res.body)).not.toContain('秘密の内部情報');
  });

  it('参照 ID と同じ値がログに出力される', async () => {
    const spy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    const res = await request(t.app.getHttpServer()).get('/test-boom');

    const logged = spy.mock.calls.map((args) => args.map(String).join(' ')).join('\n');
    spy.mockRestore();
    expect(logged).toContain(res.body.referenceId);
  });

  it('400・404 以外の 4xx は REQUEST_FAILED と固定の文言で返す（VALIDATION_FAILED にしない）', async () => {
    const res = await request(t.app.getHttpServer()).get('/test-boom/forbidden');

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      code: 'REQUEST_FAILED',
      message: 'リクエストを処理できませんでした',
      referenceId: expect.any(String),
    });
  });

  it('ログにはクエリ（利用者の座標など）を出さない', async () => {
    const spy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await request(t.app.getHttpServer()).get('/test-boom').query({ lat: 35.681236, lng: 139.767125 });

    const logged = spy.mock.calls.map((args) => args.map(String).join(' ')).join('\n');
    spy.mockRestore();
    expect(logged).toContain('/test-boom');
    expect(logged).not.toContain('35.681236');
  });

  it('取り込みの記録がないときの GET /imports/latest は、専用の文言で 404 と NOT_FOUND を返す', async () => {
    // このアプリでは取り込みを実行していない
    const res = await request(t.app.getHttpServer()).get('/imports/latest');

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ code: 'NOT_FOUND', message: '取り込みの記録がありません' });
  });

  it('存在しないパスは 404 と NOT_FOUND を共通形式で返す', async () => {
    const res = await request(t.app.getHttpServer()).get('/no-such-path');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ code: 'NOT_FOUND', message: expect.any(String), referenceId: expect.any(String) });
  });
});
