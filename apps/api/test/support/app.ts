import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { AppModule } from '../../src/app.module.ts';
import { configureApp } from '../../src/bootstrap.ts';
import { startPostgis } from './postgis.ts';

export type TestApp = { app: INestApplication; container: StartedPostgreSqlContainer; close: () => Promise<void> };

type Options = {
  /** テスト専用のコントローラー（想定外の例外を起こす等） */
  controllers?: Type[];
  env?: Record<string, string>;
  /** 差し替える部品（外部サービスのテストダブル等） */
  overrides?: { token: unknown; useValue: unknown }[];
};

/** 実 PostGIS を起動し、本番と同じ設定（configureApp）のアプリを返す */
export const startTestApp = async ({ controllers = [], env = {}, overrides = [] }: Options = {}): Promise<TestApp> => {
  const container = await startPostgis();
  // 環境変数は close() で元に戻す（後から実行されるテストに残さない）
  vi.stubEnv('DATABASE_URL', container.getConnectionUri());
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);

  let builder = Test.createTestingModule({ imports: [AppModule], controllers });
  for (const { token, useValue } of overrides) {
    builder = builder.overrideProvider(token).useValue(useValue);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return {
    app,
    container,
    close: async () => {
      await app.close();
      await container.stop();
      vi.unstubAllEnvs();
    },
  };
};
