// 開発用: 保存すると API を作り直して再起動する（pnpm --filter api dev）。
// NestJS のデコレーターは Node の型の除去では動かないため、tsc --watch でビルドし、出力を node --watch で動かす。
// シェルの & を使わないのは、Windows でも同じように動かすため。
// tsc もシェルや pnpm を挟まずに Node で直接起動する（止めるときに、子プロセスが残らないように）。
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

// docker-compose.dev.yml で公開した DB に接続する（このスクリプトは .env を読まないため、DB_PORT を変えたら同じ値を渡す）。
// Web（pnpm --filter web dev）が 3000 番を使うため、API は 3001 番
const env = {
  ...process.env,
  PORT: process.env.PORT ?? '3001',
  DATABASE_URL: process.env.DATABASE_URL ?? `postgres://spot:spot@localhost:${process.env.DB_PORT ?? '5433'}/spot`,
  SWAGGER_ENABLED: process.env.SWAGGER_ENABLED ?? 'true',
};
const tscBin = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const tsc = [tscBin, '-p', 'tsconfig.build.json'];

// 最初に 1 回ビルドしてから起動する（dist がない状態で node を起動しない）
const first = spawnSync(process.execPath, tsc, { stdio: 'inherit' });
if (first.status !== 0) process.exit(first.status ?? 1);

const children = [
  spawn(process.execPath, [...tsc, '--watch', '--preserveWatchOutput'], { stdio: 'inherit' }),
  spawn(process.execPath, ['--watch-path=dist', '--enable-source-maps', 'dist/main.js'], { stdio: 'inherit', env }),
];
const stop = () => {
  for (const child of children) child.kill();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const child of children) child.on('exit', (code) => (stop(), process.exit(code ?? 0)));
