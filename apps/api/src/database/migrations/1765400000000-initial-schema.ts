import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1765400000000 implements MigrationInterface {
  name = 'InitialSchema1765400000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS postgis');

    // 位置は geography（メートル単位で正確に距離を計算する）+ GiST インデックス（ADR-0002）
    await queryRunner.query(`
      CREATE TABLE spots (
        id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name       text NOT NULL,
        category   text NOT NULL,
        address    text NULL,
        location   geography(Point, 4326) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await queryRunner.query('CREATE INDEX spots_location_idx ON spots USING GIST (location)');

    await queryRunner.query(`
      CREATE TABLE import_runs (
        id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        file_checksum text NULL,
        status        text NOT NULL CHECK (status IN ('succeeded', 'partially_succeeded', 'failed')),
        error_code    text NULL,
        total_rows    integer NOT NULL DEFAULT 0,
        imported_rows integer NOT NULL DEFAULT 0,
        skipped_rows  integer NOT NULL DEFAULT 0,
        started_at    timestamptz NOT NULL,
        finished_at   timestamptz NOT NULL
      )`);
    await queryRunner.query('CREATE INDEX import_runs_started_at_idx ON import_runs (started_at DESC)');

    await queryRunner.query(`
      CREATE TABLE import_errors (
        id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        import_run_id uuid NOT NULL REFERENCES import_runs (id) ON DELETE CASCADE,
        row_number    integer NOT NULL,
        raw_row       text NOT NULL,
        reason_code   text NOT NULL,
        message       text NOT NULL
      )`);
    await queryRunner.query('CREATE INDEX import_errors_run_idx ON import_errors (import_run_id)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE import_errors');
    await queryRunner.query('DROP TABLE import_runs');
    await queryRunner.query('DROP TABLE spots');
  }
}
