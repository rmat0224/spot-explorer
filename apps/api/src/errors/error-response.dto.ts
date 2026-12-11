import { ApiProperty } from '@nestjs/swagger';
import { ErrorCode } from './error-codes.ts';

/** API のエラーレスポンスの共通形式（ADR-0003） */
export class ErrorResponse {
  @ApiProperty({ enum: Object.values(ErrorCode), description: '安定した識別子。文言が変わってもコードは変わらない' })
  code: ErrorCode;

  @ApiProperty({ description: '画面に表示できる説明' })
  message: string;

  @ApiProperty({ format: 'uuid', description: '問い合わせ時に運営がログを引くための参照 ID' })
  referenceId: string;
}
