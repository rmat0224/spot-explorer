import { randomUUID } from 'node:crypto';
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppException } from './app-exception.ts';
import { CLIENT_CLOSED_REQUEST } from './client-closed.ts';
import { ErrorCode, REQUEST_FAILED_MESSAGE } from './error-codes.ts';
import type { ErrorResponse } from './error-response.dto.ts';

/**
 * すべての例外を { code, message, referenceId } の形に変換する（ADR-0003）。
 * 参照 ID はリクエストごとに発行し、同じ値をログに出す。内部の情報はレスポンスに含めない。
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const referenceId = randomUUID();
    const body = this.toBody(exception, referenceId);
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    // 利用者の中断は障害ではないため記録しない（Web の中継と同じ扱い）
    if (status !== CLIENT_CLOSED_REQUEST) this.log(request, status, body, exception);

    response.status(status).json(body);
  }

  private log(request: Request, status: number, body: ErrorResponse, exception: unknown): void {
    // クエリ（利用者の座標など）はログに出さない
    const summary = `${request.method} ${request.path} → ${status} ${body.code} 参照ID=${body.referenceId}`;
    if (status >= 500) {
      this.logger.error(summary, exception instanceof Error ? exception.stack : String(exception));
    } else {
      this.logger.warn(`${summary} ${body.message}`);
    }
  }

  private toBody(exception: unknown, referenceId: string): ErrorResponse {
    if (exception instanceof AppException) {
      return { code: exception.code, message: exception.message, referenceId };
    }
    if (exception instanceof HttpException && exception.getStatus() === HttpStatus.NOT_FOUND) {
      // 未知のパスなど。Nest の既定の文言（英文・パスを含む）は出さない
      return { code: ErrorCode.NOT_FOUND, message: '見つかりません', referenceId };
    }
    if (exception instanceof HttpException && exception.getStatus() === HttpStatus.BAD_REQUEST) {
      return { code: ErrorCode.VALIDATION_FAILED, message: '入力が不正です', referenceId };
    }
    if (exception instanceof HttpException && exception.getStatus() < 500) {
      // 400・404 以外の 4xx。公開したコードは変えないため、検証エラーとは区別する
      return { code: ErrorCode.REQUEST_FAILED, message: REQUEST_FAILED_MESSAGE, referenceId };
    }
    return {
      code: ErrorCode.INTERNAL_ERROR,
      message: 'サーバーでエラーが発生しました。参照 ID を添えてお問い合わせください',
      referenceId,
    };
  }
}
