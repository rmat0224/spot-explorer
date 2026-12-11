import type { MigrationInterface, QueryRunner } from 'typeorm';

export class GeocodeCacheExpiresIndex1765420000000 implements MigrationInterface {
  name = 'GeocodeCacheExpiresIndex1765420000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // 期限切れの行の削除に使う
    await queryRunner.query('CREATE INDEX geocode_cache_expires_at_idx ON geocode_cache (expires_at)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX geocode_cache_expires_at_idx');
  }
}
