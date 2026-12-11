import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiProperty } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AppException } from '../errors/app-exception.ts';
import { ErrorCode, type ImportFatalCode } from '../errors/error-codes.ts';
import { ErrorResponse } from '../errors/error-response.dto.ts';
import { ImportRun, ImportStatus } from './import-run.entity.ts';

export class LatestImportResponse {
  @ApiProperty({ format: 'uuid', description: '問い合わせ時に運営がログを引くための参照 ID（import_runs.id）' })
  referenceId: string;

  @ApiProperty({ enum: Object.values(ImportStatus) })
  status: ImportStatus;

  @ApiProperty({
    enum: Object.values(ErrorCode).filter((code) => code.startsWith('IMPORT_')),
    nullable: true,
    description: '致命的エラーのコード（IMPORT_*）。成功・一部スキップのときは null',
  })
  errorCode: ImportFatalCode | null;

  @ApiProperty()
  totalRows: number;

  @ApiProperty()
  importedRows: number;

  @ApiProperty()
  skippedRows: number;

  @ApiProperty({ format: 'date-time' })
  startedAt: string;

  @ApiProperty({ format: 'date-time' })
  finishedAt: string;
}

@Controller('imports')
export class ImportsController {
  constructor(@InjectRepository(ImportRun) private readonly runs: Repository<ImportRun>) {}

  /** 最新の取り込み結果。取り込みの失敗もこの API 自体の成功（200）として返す（ADR-0003） */
  @Get('latest')
  @ApiOperation({ summary: '最新の取り込み結果', description: '起動時の取り込みの結果。失敗もこの API の成功（200）として返す' })
  @ApiOkResponse({ type: LatestImportResponse })
  @ApiNotFoundResponse({ type: ErrorResponse, description: 'NOT_FOUND（取り込みの記録がない）' })
  async latest(): Promise<LatestImportResponse> {
    const [run] = await this.runs.find({ order: { startedAt: 'DESC' }, take: 1 });
    if (!run) throw new AppException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, '取り込みの記録がありません');

    // 行エラーの詳細（元の行データ）は含めない
    return {
      referenceId: run.id,
      status: run.status,
      errorCode: run.errorCode as ImportFatalCode | null,
      totalRows: run.totalRows,
      importedRows: run.importedRows,
      skippedRows: run.skippedRows,
      startedAt: run.startedAt.toISOString(),
      finishedAt: run.finishedAt.toISOString(),
    };
  }
}
