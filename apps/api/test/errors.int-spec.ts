import { Controller, Get, Logger } from '@nestjs/common';
import request from 'supertest';
import { startTestApp, type TestApp } from './support/app.ts';

@Controller('test-boom')
class BoomController {
  @Get()
  boom(): never {
    throw new Error('秘密の内部情報');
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

  it('存在しないパスは 404 と NOT_FOUND を共通形式で返す', async () => {
    const res = await request(t.app.getHttpServer()).get('/no-such-path');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ code: 'NOT_FOUND', message: expect.any(String), referenceId: expect.any(String) });
  });
});
