import { parseSpotCsv } from './spot-csv.ts';

const HEADER = 'name,category,lat,long,address';
const encode = (text: string): Uint8Array => new TextEncoder().encode(text);

describe('parseSpotCsv', () => {
  it('正しいヘッダーと 1 行のデータを解析できる', () => {
    const result = parseSpotCsv(encode(`${HEADER}\n東京タワー,観光名所,35.658581,139.745433,東京都港区\n`));

    expect(result).toEqual({
      ok: true,
      columnCount: 5,
      rows: [
        {
          lineNumber: 2,
          raw: '東京タワー,観光名所,35.658581,139.745433,東京都港区',
          columnCount: 5,
          fields: { name: '東京タワー', category: '観光名所', lat: '35.658581', long: '139.745433', address: '東京都港区' },
        },
      ],
    });
  });

  it('先頭の BOM を無視する', () => {
    const result = parseSpotCsv(encode(`\uFEFF${HEADER}\nA,B,1,2,C\n`));

    expect(result.ok).toBe(true);
  });

  it('ダブルクォートで囲まれた値（カンマを含む住所など）を解析できる', () => {
    const result = parseSpotCsv(encode(`${HEADER}\nA,B,1,2,"東京都,港区"\n`));

    expect(result.ok && result.rows[0]?.fields.address).toBe('東京都,港区');
  });

  it('末尾の改行・空行を行として扱わない', () => {
    const result = parseSpotCsv(encode(`${HEADER}\nA,B,1,2,C\n\n\n`));

    expect(result.ok && result.rows).toHaveLength(1);
  });

  it('必須の列が欠けている場合は IMPORT_HEADER_INVALID', () => {
    const result = parseSpotCsv(encode('name,category,lat,lng,address\nA,B,1,2,C\n'));

    expect(result).toMatchObject({ ok: false, code: 'IMPORT_HEADER_INVALID' });
  });

  it('列の順番が入れ替わっていても、列名で対応付けて解析できる', () => {
    const result = parseSpotCsv(encode('address,long,lat,category,name\nC,2,1,B,A\n'));

    expect(result.ok && result.rows[0]?.fields).toEqual({ name: 'A', category: 'B', lat: '1', long: '2', address: 'C' });
  });

  it('必須以外の列は無視する', () => {
    const result = parseSpotCsv(encode(`${HEADER},memo\nA,B,1,2,C,メモ\n`));

    expect(result.ok && result.rows[0]?.fields).toEqual({ name: 'A', category: 'B', lat: '1', long: '2', address: 'C' });
  });

  it('UTF-8 として読めない場合は IMPORT_FILE_UNREADABLE', () => {
    const shiftJis = new Uint8Array([0x93, 0x8c, 0x8b, 0x9e]); // 「東京」の Shift_JIS
    const bytes = new Uint8Array([...encode(`${HEADER}\n`), ...shiftJis]);

    expect(parseSpotCsv(bytes)).toMatchObject({ ok: false, code: 'IMPORT_FILE_UNREADABLE' });
  });

  it('行番号は CSV ファイル上の行番号（ヘッダーが 1 行目）で記録する', () => {
    const result = parseSpotCsv(encode(`${HEADER}\nA,B,1,2,C\nD,E,3,4,F\n`));

    expect(result.ok && result.rows.map((row) => row.lineNumber)).toEqual([2, 3]);
  });

  it('値の途中にダブルクォートがある行も、値として解析する', () => {
    const result = parseSpotCsv(encode(`${HEADER}\nカフェ "ABC" 店,B,1,2,C\n`));

    expect(result.ok && result.rows[0]?.fields.name).toBe('カフェ "ABC" 店');
  });

  it('閉じクォートの後ろに文字が続く値も、値として解析する（ファイル全体を失敗にしない）', () => {
    const result = parseSpotCsv(encode(`${HEADER}\n"カフェ"ABC,B,1,2,C\nD,E,3,4,F\n`));

    expect(result.ok && result.rows.map((row) => row.fields.name)).toEqual(['"カフェ"ABC', 'D']);
  });

  // 行単位でスキップする（skip_records_with_error）と、閉じていないクォート以降の有効な行が
  // 黙って失われることを確認したため、ファイル全体を致命的エラーとする
  it('クォートが閉じていない場合は、以降の行を区切れないため IMPORT_CSV_MALFORMED', () => {
    const result = parseSpotCsv(encode(`${HEADER}\n"A,B,1,2,C\nD,E,3,4,F\n`));

    expect(result).toMatchObject({ ok: false, code: 'IMPORT_CSV_MALFORMED' });
  });

  it('改行を含む値があっても、行番号はレコードの開始行', () => {
    const result = parseSpotCsv(encode(`${HEADER}\nA,B,1,2,"東京\n港区"\nD,E,3,4,F\n`));

    expect(result.ok && result.rows.map((row) => row.lineNumber)).toEqual([2, 4]);
  });

  it('列数の異なる行も、列数を付けて返す（判定は検証で行う）', () => {
    const result = parseSpotCsv(encode(`${HEADER}\nA,B,1\n`));

    expect(result.ok && result.rows[0]?.columnCount).toBe(3);
  });
});
