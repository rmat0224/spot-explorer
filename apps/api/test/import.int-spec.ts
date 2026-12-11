import { writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { ImportService } from '../src/import/import.service.ts';
import { startTestApp, type TestApp } from './support/app.ts';

const SEED_CSV = join(import.meta.dirname, '../data/spots.csv');
const HEADER = 'name,category,lat,long,address';

describe('取り込み処理', () => {
  let t: TestApp;
  let service: ImportService;
  let db: DataSource;
  let dir: string;

  const csv = async (name: string, content: string): Promise<string> => {
    const path = join(dir, name);
    await writeFile(path, content);
    return path;
  };
  const replaceAllWith = async (rows: number): Promise<void> => {
    const body = Array.from({ length: rows }, (_, i) => `S${i},B,35,139,C`).join('\n');
    await service.run(await csv(`seed-${rows}.csv`, `${HEADER}\n${body}\n`));
  };
  const count = async (table: string): Promise<number> =>
    Number((await db.query(`SELECT count(*)::int AS n FROM ${table}`))[0].n);

  beforeAll(async () => {
    t = await startTestApp();
    service = t.app.get(ImportService);
    db = t.app.get(DataSource);
    dir = await mkdtemp(join(tmpdir(), 'spot-import-'));
  });

  afterAll(async () => {
    await t?.close();
  });

  it('提供 CSV を取り込むと 200 件が登録される', async () => {
    const run = await service.run(SEED_CSV);

    expect(run).toMatchObject({ status: 'succeeded', totalRows: 200, importedRows: 200, skippedRows: 0, errorCode: null });
    expect(await count('spots')).toBe(200);
  });

  it('緯度・経度の順序: 東京タワーは東京駅から約 3.2 km の距離にある', async () => {
    await service.run(SEED_CSV);

    const [row] = await db.query(
      `SELECT ST_Distance(location, ST_SetSRID(ST_MakePoint(139.767125, 35.681236), 4326)::geography, false) AS meters
         FROM spots WHERE name = '東京タワー'`,
    );
    expect(row.meters).toBeGreaterThan(3_100);
    expect(row.meters).toBeLessThan(3_300);
  });

  it('2 回目の取り込みで全件が入れ替わる（件数は同じ、ID は新しい）', async () => {
    await service.run(SEED_CSV);
    const before = (await db.query('SELECT id FROM spots')).map((r: { id: string }) => r.id);

    await service.run(SEED_CSV);
    const after = (await db.query('SELECT id FROM spots')).map((r: { id: string }) => r.id);

    expect(after).toHaveLength(200);
    expect(after.filter((id: string) => before.includes(id))).toEqual([]);
  });

  it('不正行を含む CSV では有効行のみ登録され、行番号・元の行・理由コードが残る', async () => {
    const path = await csv('partial.csv', `${HEADER}\nA,B,35,139,C\nD,E,abc,139,F\n`);

    const run = await service.run(path);

    expect(run).toMatchObject({ status: 'partially_succeeded', totalRows: 2, importedRows: 1, skippedRows: 1 });
    expect(await count('spots')).toBe(1);
    const errors = await db.query('SELECT row_number, raw_row, reason_code FROM import_errors WHERE import_run_id = $1', [
      run.id,
    ]);
    expect(errors).toEqual([{ row_number: 3, raw_row: 'D,E,abc,139,F', reason_code: 'ROW_NOT_A_NUMBER' }]);
  });

  it.each([
    ['ヘッダーが不正', 'header.csv', 'name,lat\nA,1\n', 'IMPORT_HEADER_INVALID'],
    ['有効行が 0 件', 'empty.csv', `${HEADER}\nA,B,abc,1,C\n`, 'IMPORT_NO_VALID_ROWS'],
  ])('致命的エラー（%s）の場合、既存のスポットは残り、状態は failed', async (_label, name, content, code) => {
    await service.run(SEED_CSV);
    const path = await csv(name, content);

    const run = await service.run(path);

    expect(run).toMatchObject({ status: 'failed', errorCode: code });
    expect(await count('spots')).toBe(200);
  });

  it('ファイルが存在しない場合は IMPORT_FILE_UNREADABLE', async () => {
    const run = await service.run(join(dir, 'missing.csv'));

    expect(run).toMatchObject({ status: 'failed', errorCode: 'IMPORT_FILE_UNREADABLE', fileChecksum: null });
  });

  it('入れ替えの途中で想定外の例外が起きても、ロールバックされ、取り込みの記録は残る', async () => {
    await service.run(SEED_CSV);
    const spy = vi.spyOn(service, 'insertSpots').mockRejectedValueOnce(new Error('boom'));

    const run = await service.run(SEED_CSV);
    spy.mockRestore();

    expect(run).toMatchObject({ status: 'failed', errorCode: 'IMPORT_UNEXPECTED' });
    expect(await count('spots')).toBe(200);
    const [saved] = await db.query('SELECT status, error_code FROM import_runs WHERE id = $1', [run.id]);
    expect(saved).toEqual({ status: 'failed', error_code: 'IMPORT_UNEXPECTED' });
  });

  it('有効行が 0 件の回は、全行をスキップした件数として記録する（import_errors の件数と一致させる）', async () => {
    const run = await service.run(await csv('fatal-skip.csv', `${HEADER}\nA,B,abc,1,C\nD,E,abc,1,F\n`));

    expect(run).toMatchObject({ status: 'failed', errorCode: 'IMPORT_NO_VALID_ROWS', totalRows: 2, importedRows: 0, skippedRows: 2 });
    const [{ n }] = await db.query('SELECT count(*)::int AS n FROM import_errors WHERE import_run_id = $1', [run.id]);
    expect(n).toBe(2);
  });

  it('入れ替え中の想定外の例外で失敗した回は、行をスキップしたわけではないためスキップ件数を 0 とする', async () => {
    vi.spyOn(service, 'insertSpots').mockRejectedValueOnce(new Error('boom'));

    const run = await service.run(SEED_CSV);

    expect(run).toMatchObject({ status: 'failed', errorCode: 'IMPORT_UNEXPECTED', totalRows: 200, skippedRows: 0 });
  });

  it('NUL 文字を含む行はスキップされ、元の行は保存できる形に置き換えて記録される', async () => {
    const run = await service.run(await csv('nul.csv', `${HEADER}\nA,B,35,139,C\nD\u0000,E,35,139,F\n`));

    expect(run).toMatchObject({ status: 'partially_succeeded', importedRows: 1, skippedRows: 1 });
    const [error] = await db.query('SELECT raw_row, reason_code FROM import_errors WHERE import_run_id = $1', [run.id]);
    expect(error).toEqual({ raw_row: 'D\uFFFD,E,35,139,F', reason_code: 'ROW_INVALID_CHARACTER' });
  });

  describe('取り込みの記録の書き込みに失敗した場合', () => {
    type Recordable = { record: (...args: unknown[]) => Promise<unknown> };
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('入れ替えが成功していれば、結果は succeeded のまま返り、例外は外に出ない', async () => {
      await replaceAllWith(1);
      const spy = vi.spyOn(service as unknown as Recordable, 'record').mockRejectedValueOnce(new Error('db down'));

      const run = await service.run(SEED_CSV);

      expect(spy).toHaveBeenCalled();
      expect(run).toMatchObject({ status: 'succeeded', importedRows: 200 });
      expect(await count('spots')).toBe(200);
    });

    it('失敗の記録も書き込めなくても、例外は外に出ない（アプリの起動を止めない）', async () => {
      const spy = vi
        .spyOn(service as unknown as Recordable, 'record')
        .mockRejectedValue(new Error('db down'));

      const run = await service.run(join(dir, 'missing.csv'));

      expect(spy).toHaveBeenCalled();
      expect(run).toMatchObject({ status: 'failed', errorCode: 'IMPORT_FILE_UNREADABLE' });
    });
  });

  it('ファイルのハッシュ値・件数・開始と終了の時刻が記録される', async () => {
    const run = await service.run(SEED_CSV);

    const [saved] = await db.query('SELECT * FROM import_runs WHERE id = $1', [run.id]);
    expect(saved.file_checksum).toMatch(/^[0-9a-f]{64}$/);
    expect(saved.total_rows).toBe(200);
    expect(saved.finished_at.getTime()).toBeGreaterThanOrEqual(saved.started_at.getTime());
  });

  describe('GET /imports/latest', () => {
    it('最新の取り込み回の状態・件数・参照 ID を 200 で返す', async () => {
      const run = await service.run(await csv('latest.csv', `${HEADER}\nA,B,35,139,C\nD,E,abc,139,F\n`));

      const res = await request(t.app.getHttpServer()).get('/imports/latest');

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        referenceId: run.id,
        status: 'partially_succeeded',
        errorCode: null,
        totalRows: 2,
        importedRows: 1,
        skippedRows: 1,
      });
    });

    it('致命的エラーの回では、エラーコードを含めて 200 で返す', async () => {
      await service.run(await csv('fatal.csv', 'x\n1\n'));

      const res = await request(t.app.getHttpServer()).get('/imports/latest');

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: 'failed', errorCode: 'IMPORT_HEADER_INVALID' });
    });

    it('行エラーの詳細（元の行データ）はレスポンスに含めない', async () => {
      await service.run(await csv('secret.csv', `${HEADER}\nA,B,35,139,C\n秘密,E,abc,139,F\n`));

      const res = await request(t.app.getHttpServer()).get('/imports/latest');

      expect(JSON.stringify(res.body)).not.toContain('秘密');
    });
  });
});
