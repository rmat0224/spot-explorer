import { Controller, Get, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AppException } from '../errors/app-exception.ts';
import { ErrorCode } from '../errors/error-codes.ts';
import { ImportRun } from './import-run.entity.ts';

export type LatestImportResponse = {
  /** 問い合わせ時に運営がログを引くための参照 ID（import_runs.id） */
  referenceId: string;
  status: ImportRun['status'];
  errorCode: string | null;
  totalRows: number;
  importedRows: number;
  skippedRows: number;
  startedAt: string;
  finishedAt: string;
};

@Controller('imports')
export class ImportsController {
  constructor(@InjectRepository(ImportRun) private readonly runs: Repository<ImportRun>) {}

  /** 最新の取り込み結果。取り込みの失敗もこの API 自体の成功（200）として返す（ADR-0003） */
  @Get('latest')
  async latest(): Promise<LatestImportResponse> {
    const [run] = await this.runs.find({ order: { startedAt: 'DESC' }, take: 1 });
    if (!run) throw new AppException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, '取り込みの記録がありません');

    // 行エラーの詳細（元の行データ）は含めない
    return {
      referenceId: run.id,
      status: run.status,
      errorCode: run.errorCode,
      totalRows: run.totalRows,
      importedRows: run.importedRows,
      skippedRows: run.skippedRows,
      startedAt: run.startedAt.toISOString(),
      finishedAt: run.finishedAt.toISOString(),
    };
  }
}
