import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Injectable, Logger } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { ErrorCode, type ImportFatalCode } from '../errors/error-codes.ts';
import { Spot, toPoint } from '../spots/spot.entity.ts';
import { ImportError } from './import-error.entity.ts';
import { ImportRun, ImportStatus } from './import-run.entity.ts';
import { parseSpotCsv } from './spot-csv.ts';
import { validateRows, type RowError, type ValidSpot } from './validate-rows.ts';

// 1 回の INSERT で登録する件数。PostgreSQL のパラメーター数の上限（65,535）に当たらないように分ける
const INSERT_CHUNK_SIZE = 1_000;

const chunk = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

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
        // manager.delete(Spot, {}) は空の条件を拒否するため、QueryBuilder で全件を削除する
        await manager.createQueryBuilder().delete().from(Spot).execute();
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

  /** スポットを一括登録する */
  async insertSpots(manager: EntityManager, spots: Pick<ValidSpot, 'name' | 'category' | 'address' | 'lat' | 'lng'>[]): Promise<void> {
    for (const part of chunk(spots, INSERT_CHUNK_SIZE)) {
      await manager.insert(
        Spot,
        part.map(({ name, category, address, lat, lng }) => ({ name, category, address, location: toPoint({ lat, lng }) })),
      );
    }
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
      for (const part of chunk(errors, INSERT_CHUNK_SIZE)) {
        await manager.insert(
          ImportError,
          part.map((e) => ({
            importRunId: run.id,
            rowNumber: e.lineNumber,
            // NUL（U+0000）は text 型に保存できないため、置換文字に置き換えて残す
            rawRow: e.raw.replaceAll('\u0000', '\uFFFD'),
            reasonCode: e.code,
            message: e.message,
          })),
        );
      }
    });
  }
}
