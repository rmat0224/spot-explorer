import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { ErrorCode, type ImportFatalCode } from '../errors/error-codes.ts';
import { ImportRun, ImportStatus } from './import-run.entity.ts';
import { parseSpotCsv } from './spot-csv.ts';
import { validateRows, type RowError, type ValidSpot } from './validate-rows.ts';

class FatalImportError extends Error {
  constructor(
    readonly code: ImportFatalCode,
    message: string,
  ) {
    super(message);
  }
}

/**
 * CSV をデータセットのスナップショットとして取り込み、スポットを全件入れ替える（ADR-0002）。
 * 取り込みの記録は、入れ替えのトランザクションとは別に書く（ロールバックで消えないように）。
 */
@Injectable()
export class ImportService {
  private readonly logger = new Logger(ImportService.name);

  constructor(private readonly dataSource: DataSource) {}

  async run(filePath: string): Promise<ImportRun> {
    const startedAt = new Date();
    let fileChecksum: string | null = null;
    let totalRows = 0;
    let rowErrors: RowError[] = [];

    const finish = (status: ImportStatus, importedRows: number, errorCode: string | null): Promise<ImportRun> =>
      this.record(
        Object.assign(new ImportRun(), {
          id: randomUUID(),
          fileChecksum,
          status,
          errorCode,
          totalRows,
          importedRows,
          skippedRows: totalRows - importedRows,
          startedAt,
          finishedAt: new Date(),
        }),
        rowErrors,
      );

    try {
      const bytes = await this.read(filePath);
      fileChecksum = createHash('sha256').update(bytes).digest('hex');

      const parsed = parseSpotCsv(bytes);
      if (!parsed.ok) throw new FatalImportError(parsed.code, parsed.message);
      totalRows = parsed.rows.length;

      const { spots, errors } = validateRows(parsed.rows, parsed.columnCount);
      rowErrors = errors;
      if (spots.length === 0) throw new FatalImportError(ErrorCode.IMPORT_NO_VALID_ROWS, '有効な行が 1 件もありません');

      await this.dataSource.transaction(async (manager) => {
        await manager.query('DELETE FROM spots');
        await this.insertSpots(manager, spots);
      });

      const run = await finish(
        errors.length > 0 ? ImportStatus.PARTIALLY_SUCCEEDED : ImportStatus.SUCCEEDED,
        spots.length,
        null,
      );
      this.logger.log(
        `取り込み完了: ${run.importedRows}/${run.totalRows} 件（スキップ ${run.skippedRows} 件）参照ID=${run.id}`,
      );
      return run;
    } catch (error) {
      const code = error instanceof FatalImportError ? error.code : ErrorCode.IMPORT_UNEXPECTED;
      const run = await finish(ImportStatus.FAILED, 0, code);
      this.logger.error(`取り込み失敗: ${code} 参照ID=${run.id}`, error instanceof Error ? error.stack : String(error));
      return run;
    }
  }

  /** スポットを一括登録する。ST_MakePoint は (経度, 緯度) の順であることに注意 */
  async insertSpots(manager: EntityManager, spots: ValidSpot[]): Promise<void> {
    await manager.query(
      `INSERT INTO spots (name, category, address, location)
       SELECT name, category, address, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
         FROM unnest($1::text[], $2::text[], $3::text[], $4::float8[], $5::float8[]) AS t(name, category, address, lat, lng)`,
      [
        spots.map((s) => s.name),
        spots.map((s) => s.category),
        spots.map((s) => s.address),
        spots.map((s) => s.lat),
        spots.map((s) => s.lng),
      ],
    );
  }

  private async read(filePath: string): Promise<Uint8Array> {
    try {
      return await readFile(filePath);
    } catch (error) {
      throw new FatalImportError(ErrorCode.IMPORT_FILE_UNREADABLE, `ファイルを読み込めません: ${String(error)}`);
    }
  }

  private async record(run: ImportRun, errors: RowError[]): Promise<ImportRun> {
    await this.dataSource.transaction(async (manager) => {
      await manager.save(run);
      if (errors.length > 0) {
        await manager.query(
          `INSERT INTO import_errors (import_run_id, row_number, raw_row, reason_code, message)
           SELECT $1, * FROM unnest($2::int[], $3::text[], $4::text[], $5::text[])`,
          [
            run.id,
            errors.map((e) => e.lineNumber),
            errors.map((e) => e.raw),
            errors.map((e) => e.code),
            errors.map((e) => e.message),
          ],
        );
      }
    });
    return run;
  }
}
