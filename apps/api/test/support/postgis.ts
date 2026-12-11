import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';

// 本番と同じ PostGIS イメージで起動する（docker-compose.yml と合わせる）
// 公式の postgis/postgis は amd64 版しかないため、arm64 版もあるイメージをダイジェストで固定して使う（ADR-0006）
export const POSTGIS_IMAGE =
  'imresamu/postgis:17-3.5@sha256:35fe7dceda62bfe7d2965b0ba78d915ff9f901b5e0466d633ecc58421b5b5210';

export const startPostgis = (): Promise<StartedPostgreSqlContainer> =>
  new PostgreSqlContainer(POSTGIS_IMAGE).start();
