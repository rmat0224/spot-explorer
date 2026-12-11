import { randomUUID } from 'node:crypto';
import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppException } from './app-exception.ts';
import { ErrorCode } from './error-codes.ts';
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

    const summary = `${request.method} ${request.url} → ${status} ${body.code} 参照ID=${referenceId}`;
    if (status >= 500) {
      this.logger.error(summary, exception instanceof Error ? exception.stack : String(exception));
    } else {
      this.logger.warn(`${summary} ${body.message}`);
    }

    response.status(status).json(body);
  }

  private toBody(exception: unknown, referenceId: string): ErrorResponse {
    if (exception instanceof AppException) {
      return { code: exception.code, message: exception.message, referenceId };
    }
    if (exception instanceof HttpException && exception.getStatus() === HttpStatus.NOT_FOUND) {
      return { code: ErrorCode.NOT_FOUND, message: '見つかりません', referenceId };
    }
    if (exception instanceof HttpException && exception.getStatus() < 500) {
      return { code: ErrorCode.VALIDATION_FAILED, message: exception.message, referenceId };
    }
    return {
      code: ErrorCode.INTERNAL_ERROR,
      message: 'サーバーでエラーが発生しました。参照 ID を添えてお問い合わせください',
      referenceId,
    };
  }
}
