import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { GeocodeController } from '../geocode/geocode.controller.ts';
import { HealthController } from '../health/health.controller.ts';
import { ImportsController } from '../import/imports.controller.ts';
import { SpotsController } from '../spots/spots.controller.ts';
import { buildOpenApiDocument } from './document.ts';

// コミット済みの OpenAPI の定義。フロントの型（apps/web/src/lib/api/schema.d.ts）はここから生成する
const COMMITTED = join(import.meta.dirname, '../../openapi.json');

describe('OpenAPI の定義', () => {
  it('コミット済みの openapi.json が、API の実装から生成した定義と一致する（更新: pnpm generate:api）', async () => {
    // 定義の生成に DB は不要なため、コントローラーの依存はすべて空のモックにする
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController, ImportsController, SpotsController, GeocodeController],
    })
      .useMocker(() => ({}))
      .compile();
    const app = moduleRef.createNestApplication();
    const generated = `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`;
    await app.close();

    if (process.env.UPDATE_OPENAPI === '1') writeFileSync(COMMITTED, generated);

    expect(readFileSync(COMMITTED, 'utf-8')).toBe(generated);
  });
});
