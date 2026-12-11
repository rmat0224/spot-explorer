import { HttpException, type HttpStatus } from '@nestjs/common';
import type { ErrorCode } from './error-codes.ts';

/** エラーコードを持つ例外。共通のエラー形式（ADR-0003）でレスポンスに変換される */
export class AppException extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message, status);
  }
}
