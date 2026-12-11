import type { MigrationInterface, QueryRunner } from 'typeorm';

export class GeocodeCache1765410000000 implements MigrationInterface {
  name = 'GeocodeCache1765410000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // 逆ジオコーディングの結果のキャッシュ（ADR-0005）。address が null は「住所なし」という結果
    await queryRunner.query(`
      CREATE TABLE geocode_cache (
        key        text PRIMARY KEY,
        address    text NULL,
        expires_at timestamptz NOT NULL
      )`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE geocode_cache');
  }
}
