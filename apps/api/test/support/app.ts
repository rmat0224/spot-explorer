import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { AppModule } from '../../src/app.module.ts';
import { startPostgis } from './postgis.ts';

export type TestApp = { app: INestApplication; container: StartedPostgreSqlContainer; close: () => Promise<void> };

/** 実 PostGIS を起動し、そこに接続したアプリを返す（マイグレーションは起動時に実行される） */
export const startTestApp = async (): Promise<TestApp> => {
  const container = await startPostgis();
  process.env.DATABASE_URL = container.getConnectionUri();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return {
    app,
    container,
    close: async () => {
      await app.close();
      await container.stop();
    },
  };
};
