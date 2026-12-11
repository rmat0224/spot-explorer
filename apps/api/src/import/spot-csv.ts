import { CsvError, parse } from 'csv-parse/sync';
import { ErrorCode } from '../errors/error-codes.ts';

export const SPOT_COLUMNS = ['name', 'category', 'lat', 'long', 'address'] as const;
export type SpotColumn = (typeof SPOT_COLUMNS)[number];

export type CsvRow = {
  /** CSV ファイル上の行番号（ヘッダーが 1 行目） */
  lineNumber: number;
  /** 元の行（エラーの記録用） */
  raw: string;
  columnCount: number;
  fields: Partial<Record<SpotColumn, string>>;
};

export type ParseResult =
  | { ok: true; columnCount: number; rows: CsvRow[] }
  | {
      ok: false;
      code:
        | typeof ErrorCode.IMPORT_FILE_UNREADABLE
        | typeof ErrorCode.IMPORT_CSV_MALFORMED
        | typeof ErrorCode.IMPORT_HEADER_INVALID;
      message: string;
    };

type ParsedRecord = { record: string[]; raw: string; info: { lines: number } };

/**
 * スポットの CSV を解析する。列はヘッダーの列名で対応付け、必須以外の列は無視する。
 * 値の妥当性はここでは判定しない（validateRows の責務）。
 */
export const parseSpotCsv = (bytes: Uint8Array): ParseResult => {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, code: ErrorCode.IMPORT_FILE_UNREADABLE, message: 'UTF-8 として読み込めません' };
  }

  // BOM は TextDecoder が既定で取り除く
  let records: ParsedRecord[];
  try {
    records = parse(text, {
      skip_empty_lines: true,
      relax_column_count: true,
      // 値の途中の " は値の一部として扱う（例: カフェ "ABC" 店）
      relax_quotes: true,
      raw: true,
      info: true,
    }) as unknown as ParsedRecord[];
  } catch (error) {
    // 閉じていないクォートなど。以降の行を区切れないため、行単位でスキップできない
    if (error instanceof CsvError) {
      return { ok: false, code: ErrorCode.IMPORT_CSV_MALFORMED, message: `CSV の書式が不正です: ${error.message}` };
    }
    throw error;
  }

  const [header, ...body] = records;
  const headerNames = (header?.record ?? []).map((name) => name.trim());
  const missing = SPOT_COLUMNS.filter((column) => !headerNames.includes(column));
  if (missing.length > 0) {
    return {
      ok: false,
      code: ErrorCode.IMPORT_HEADER_INVALID,
      message: `必須の列がありません: ${missing.join(', ')}`,
    };
  }

  const indexOf = Object.fromEntries(SPOT_COLUMNS.map((column) => [column, headerNames.indexOf(column)])) as Record<
    SpotColumn,
    number
  >;

  // info.lines はレコードが終わった行。開始行は、直前のレコードが終わった行の次の行とする
  // （空行はスキップされるため、空行の直後のレコードは開始行が空行の位置になり得る）
  const rows = body.map(({ record, raw }, index): CsvRow => ({
    lineNumber: (index === 0 ? header!.info.lines : body[index - 1]!.info.lines) + 1,
    raw: raw.replace(/\r?\n$/, ''),
    columnCount: record.length,
    fields: Object.fromEntries(
      SPOT_COLUMNS.filter((column) => record[indexOf[column]] !== undefined).map((column) => [
        column,
        record[indexOf[column]],
      ]),
    ),
  }));

  return { ok: true, columnCount: headerNames.length, rows };
};
