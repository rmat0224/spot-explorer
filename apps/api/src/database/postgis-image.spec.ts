import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { POSTGIS_IMAGE } from '../../test/support/postgis.ts';

// ダイジェストは docker-compose.yml と結合テストの 2 か所にあるため、片方だけの書き換えを検出する（ADR-0006）
describe('PostGIS のイメージ', () => {
  it('docker-compose.yml と結合テストで同じイメージ（ダイジェスト）を使う', () => {
    const compose = readFileSync(join(import.meta.dirname, '../../../../docker-compose.yml'), 'utf-8');

    expect(compose).toContain(`image: ${POSTGIS_IMAGE}\n`);
  });
});
