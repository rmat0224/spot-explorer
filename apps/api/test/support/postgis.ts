import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';

// 本番と同じ PostGIS イメージで起動する（docker-compose.yml と合わせる）
export const POSTGIS_IMAGE = 'postgis/postgis:17-3.5';

export const startPostgis = (): Promise<StartedPostgreSqlContainer> =>
  new PostgreSqlContainer(POSTGIS_IMAGE).start();
