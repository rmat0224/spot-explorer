import { ErrorCode, type RowErrorCode } from '../errors/error-codes.ts';
import { SPOT_COLUMNS, type CsvRow } from './spot-csv.ts';

export type ValidSpot = {
  lineNumber: number;
  name: string;
  category: string;
  address: string | null;
  lat: number;
  lng: number;
};

export type RowError = {
  lineNumber: number;
  raw: string;
  code: RowErrorCode;
  message: string;
};

// 10 進数の表記のみを許可する（指数表記・16 進数・Infinity などは不可）
const DECIMAL = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

type Check = { ok: true; spot: Omit<ValidSpot, 'lineNumber'> } | { ok: false; code: RowErrorCode; message: string };

const check = (row: CsvRow, columnCount: number): Check => {
  if (row.columnCount !== columnCount) {
    return {
      ok: false,
      code: ErrorCode.ROW_COLUMN_MISMATCH,
      message: `列数が ${row.columnCount} です（ヘッダーは ${columnCount}）`,
    };
  }

  const value = (column: (typeof SPOT_COLUMNS)[number]): string => (row.fields[column] ?? '').trim();
  const name = value('name');
  const category = value('category');
  const lat = value('lat');
  const lng = value('long');

  // PostgreSQL の text 型は NUL（U+0000）を保存できない
  if (SPOT_COLUMNS.some((column) => (row.fields[column] ?? '').includes('\u0000'))) {
    return { ok: false, code: ErrorCode.ROW_INVALID_CHARACTER, message: 'NUL 文字を含む値は取り込めません' };
  }

  const empty = (['name', 'category', 'lat', 'long'] as const).filter((column) => value(column) === '');
  if (empty.length > 0) {
    return { ok: false, code: ErrorCode.ROW_REQUIRED_MISSING, message: `必須項目が空です: ${empty.join(', ')}` };
  }
  if (!DECIMAL.test(lat) || !DECIMAL.test(lng)) {
    return { ok: false, code: ErrorCode.ROW_NOT_A_NUMBER, message: '緯度・経度が 10 進数ではありません' };
  }

  const latValue = Number(lat);
  const lngValue = Number(lng);
  if (latValue < -90 || latValue > 90) {
    return { ok: false, code: ErrorCode.ROW_LAT_OUT_OF_RANGE, message: `緯度 ${lat} が -90〜90 の範囲外です` };
  }
  if (lngValue < -180 || lngValue > 180) {
    return { ok: false, code: ErrorCode.ROW_LNG_OUT_OF_RANGE, message: `経度 ${lng} が -180〜180 の範囲外です` };
  }

  const address = value('address');
  return { ok: true, spot: { name, category, address: address === '' ? null : address, lat: latValue, lng: lngValue } };
};

/**
 * 行を検証し、有効なスポットとエラーに振り分ける（ADR-0002）。
 * ファイル内の重複は、前後の空白を除いた全列の完全一致で判定し、最初の行を有効とする。
 */
export const validateRows = (rows: CsvRow[], columnCount: number): { spots: ValidSpot[]; errors: RowError[] } => {
  const spots: ValidSpot[] = [];
  const errors: RowError[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const result = check(row, columnCount);
    if (!result.ok) {
      errors.push({ lineNumber: row.lineNumber, raw: row.raw, code: result.code, message: result.message });
      continue;
    }

    const key = JSON.stringify(SPOT_COLUMNS.map((column) => (row.fields[column] ?? '').trim()));
    if (seen.has(key)) {
      errors.push({
        lineNumber: row.lineNumber,
        raw: row.raw,
        code: ErrorCode.ROW_DUPLICATE_IN_FILE,
        message: '先行する行と同一内容です',
      });
      continue;
    }
    seen.add(key);
    spots.push({ lineNumber: row.lineNumber, ...result.spot });
  }

  return { spots, errors };
};
