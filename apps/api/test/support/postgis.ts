import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';

// 本番と同じ PostGIS イメージで起動する（docker-compose.yml と合わせる）
// 公式の postgis/postgis は amd64 版しかないため、arm64 版もあるイメージをダイジェストで固定して使う（ADR-0006）
export const POSTGIS_IMAGE =
  'imresamu/postgis:17-3.6@sha256:ad502214bf88d074cbed19315c7b846b612e20dff0fcd8cc91bdf0f92f636b2d';

export const startPostgis = (): Promise<StartedPostgreSqlContainer> =>
  new PostgreSqlContainer(POSTGIS_IMAGE).start();
