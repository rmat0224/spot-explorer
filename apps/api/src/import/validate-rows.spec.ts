import type { CsvRow } from './spot-csv.ts';
import { validateRows } from './validate-rows.ts';

const row = (
  lineNumber: number,
  fields: Partial<Record<'name' | 'category' | 'lat' | 'long' | 'address', string>>,
  columnCount = 5,
): CsvRow => {
  const filled = { name: 'A', category: 'B', lat: '35.0', long: '139.0', address: 'C', ...fields };
  return {
    lineNumber,
    raw: Object.values(filled).join(','),
    columnCount,
    fields: filled,
  };
};

const codesOf = (rows: CsvRow[]) => validateRows(rows, 5).errors.map((error) => error.code);

describe('validateRows', () => {
  it('正しい行は数値に変換して有効として返す', () => {
    const result = validateRows([row(2, { name: '東京タワー', lat: '35.658581', long: '139.745433', address: '東京都港区' })], 5);

    expect(result.errors).toEqual([]);
    expect(result.spots).toEqual([
      { lineNumber: 2, name: '東京タワー', category: 'B', lat: 35.658581, lng: 139.745433, address: '東京都港区' },
    ]);
  });

  it('列数がヘッダーと異なる行は ROW_COLUMN_MISMATCH', () => {
    expect(codesOf([row(2, {}, 4)])).toEqual(['ROW_COLUMN_MISMATCH']);
  });

  it.each(['name', 'category', 'lat', 'long'] as const)('%s が空の行は ROW_REQUIRED_MISSING', (column) => {
    expect(codesOf([row(2, { [column]: '  ' })])).toEqual(['ROW_REQUIRED_MISSING']);
  });

  it('住所が空の行は、住所 null として取り込む', () => {
    const result = validateRows([row(2, { address: '' })], 5);

    expect(result.spots[0]?.address).toBeNull();
  });

  it('各列の前後の空白を除いて扱う', () => {
    const result = validateRows([row(2, { name: ' 東京タワー ', lat: ' 35.5 ', long: ' 139.5 ' })], 5);

    expect(result.spots[0]).toMatchObject({ name: '東京タワー', lat: 35.5, lng: 139.5 });
  });

  it.each(['abc', '1e2', 'Infinity', '0x10', '35.0.1', '-'])('緯度・経度が 10 進数でない行（%s）は ROW_NOT_A_NUMBER', (value) => {
    expect(codesOf([row(2, { lat: value })])).toEqual(['ROW_NOT_A_NUMBER']);
    expect(codesOf([row(2, { long: value })])).toEqual(['ROW_NOT_A_NUMBER']);
  });

  it('緯度は -90〜90 を有効とし、範囲外は ROW_LAT_OUT_OF_RANGE', () => {
    expect(codesOf([row(2, { lat: '-90' }), row(3, { lat: '90' })])).toEqual([]);
    expect(codesOf([row(2, { lat: '90.000001' }), row(3, { lat: '-90.1' })])).toEqual([
      'ROW_LAT_OUT_OF_RANGE',
      'ROW_LAT_OUT_OF_RANGE',
    ]);
  });

  it('経度は -180〜180 を有効とし、範囲外は ROW_LNG_OUT_OF_RANGE', () => {
    expect(codesOf([row(2, { long: '-180' }), row(3, { long: '180' })])).toEqual([]);
    expect(codesOf([row(2, { long: '180.5' })])).toEqual(['ROW_LNG_OUT_OF_RANGE']);
  });

  it('先行する行と全列一致する行は ROW_DUPLICATE_IN_FILE。最初の行は有効として扱う', () => {
    const result = validateRows([row(2, {}), row(3, { name: ' A ' })], 5);

    expect(result.spots.map((spot) => spot.lineNumber)).toEqual([2]);
    expect(result.errors).toMatchObject([{ lineNumber: 3, code: 'ROW_DUPLICATE_IN_FILE' }]);
  });

  it('座標の桁数だけが違う行は重複とみなさない', () => {
    expect(codesOf([row(2, { lat: '35.0' }), row(3, { lat: '35.00' })])).toEqual([]);
  });

  it('NUL 文字を含む値は、DB に保存できないため ROW_INVALID_CHARACTER', () => {
    expect(codesOf([row(2, { name: 'A\u0000B' })])).toEqual(['ROW_INVALID_CHARACTER']);
    expect(codesOf([row(2, { address: 'C\u0000' })])).toEqual(['ROW_INVALID_CHARACTER']);
  });

  it('エラーには行番号と元の行を残す', () => {
    const result = validateRows([row(7, { lat: 'abc' })], 5);

    expect(result.errors[0]).toMatchObject({ lineNumber: 7, raw: 'A,B,abc,139.0,C', code: 'ROW_NOT_A_NUMBER' });
  });
});
