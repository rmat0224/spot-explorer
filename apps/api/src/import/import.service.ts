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
 * スキップ件数。有効行が 0 件の回は全行がスキップされた（import_errors の件数と一致する）。
 * それ以外の失敗（読み込めない・想定外の例外など）は、行をスキップしたわけではないため 0 とする。
 */
const skippedRowsOf = (status: ImportStatus, errorCode: string | null, totalRows: number, importedRows: number): number => {
  if (status !== ImportStatus.FAILED) return totalRows - importedRows;
  return errorCode === ErrorCode.IMPORT_NO_VALID_ROWS ? totalRows : 0;
};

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

    const build = (status: ImportStatus, importedRows: number, errorCode: string | null): ImportRun =>
      Object.assign(new ImportRun(), {
        id: randomUUID(),
        fileChecksum,
        status,
        errorCode,
        totalRows,
        importedRows,
        skippedRows: skippedRowsOf(status, errorCode, totalRows, importedRows),
        startedAt,
        finishedAt: new Date(),
      });

    let run: ImportRun;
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

      run = build(errors.length > 0 ? ImportStatus.PARTIALLY_SUCCEEDED : ImportStatus.SUCCEEDED, spots.length, null);
      this.logger.log(
        `取り込み完了: ${run.importedRows}/${run.totalRows} 件（スキップ ${run.skippedRows} 件）参照ID=${run.id}`,
      );
    } catch (error) {
      const code = error instanceof FatalImportError ? error.code : ErrorCode.IMPORT_UNEXPECTED;
      run = build(ImportStatus.FAILED, 0, code);
      this.logger.error(`取り込み失敗: ${code} 参照ID=${run.id}`, error instanceof Error ? error.stack : String(error));
    }

    // 記録は入れ替えとは別に書く。記録に失敗しても、取り込みの結果は変えず、例外も外に出さない
    // （起動時の取り込みの失敗でアプリを止めない。ADR-0003）
    await this.record(run, rowErrors).catch((error: unknown) => {
      this.logger.error(
        `取り込みの記録に失敗: 参照ID=${run.id} 状態=${run.status}`,
        error instanceof Error ? error.stack : String(error),
      );
    });
    return run;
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

  private async record(run: ImportRun, errors: RowError[]): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.insert(ImportRun, run);
      if (errors.length > 0) {
        await manager.query(
          `INSERT INTO import_errors (import_run_id, row_number, raw_row, reason_code, message)
           SELECT $1, * FROM unnest($2::int[], $3::text[], $4::text[], $5::text[])`,
          [
            run.id,
            errors.map((e) => e.lineNumber),
            // NUL（U+0000）は text 型に保存できないため、置換文字に置き換えて残す
            errors.map((e) => e.raw.replaceAll('\u0000', '\uFFFD')),
            errors.map((e) => e.code),
            errors.map((e) => e.message),
          ],
        );
      }
    });
  }
}
