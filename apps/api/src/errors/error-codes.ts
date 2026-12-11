// エラーコードの一覧（docs/error-codes.md）。一度公開したコードは変更・再利用しない。
export const ErrorCode = {
  // 取り込み（致命的）
  IMPORT_FILE_UNREADABLE: 'IMPORT_FILE_UNREADABLE',
  IMPORT_HEADER_INVALID: 'IMPORT_HEADER_INVALID',
  IMPORT_NO_VALID_ROWS: 'IMPORT_NO_VALID_ROWS',
  IMPORT_UNEXPECTED: 'IMPORT_UNEXPECTED',
  // 取り込み（行単位）
  ROW_COLUMN_MISMATCH: 'ROW_COLUMN_MISMATCH',
  ROW_REQUIRED_MISSING: 'ROW_REQUIRED_MISSING',
  ROW_NOT_A_NUMBER: 'ROW_NOT_A_NUMBER',
  ROW_LAT_OUT_OF_RANGE: 'ROW_LAT_OUT_OF_RANGE',
  ROW_LNG_OUT_OF_RANGE: 'ROW_LNG_OUT_OF_RANGE',
  ROW_DUPLICATE_IN_FILE: 'ROW_DUPLICATE_IN_FILE',
  // API
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export type ImportFatalCode = Extract<ErrorCode, `IMPORT_${string}`>;
export type RowErrorCode = Extract<ErrorCode, `ROW_${string}`>;
