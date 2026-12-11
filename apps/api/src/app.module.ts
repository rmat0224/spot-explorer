import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InitialSchema1765400000000 } from './database/migrations/1765400000000-initial-schema.ts';
import { GeocodeCache1765410000000 } from './database/migrations/1765410000000-geocode-cache.ts';
import { GeocodeCacheExpiresIndex1765420000000 } from './database/migrations/1765420000000-geocode-cache-expires-index.ts';
import { GeocodeCacheEntry } from './geocode/geocode-cache-entry.entity.ts';
import { GeocodeModule } from './geocode/geocode.module.ts';
import { HealthController } from './health/health.controller.ts';
import { ImportError } from './import/import-error.entity.ts';
import { ImportRun } from './import/import-run.entity.ts';
import { ImportModule } from './import/import.module.ts';
import { Spot } from './spots/spot.entity.ts';
import { SpotsModule } from './spots/spots.module.ts';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      // 接続先は起動時に環境変数から読む（テストではコンテナの接続先を渡す）
      useFactory: () => ({
        type: 'postgres',
        url: process.env.DATABASE_URL,
        entities: [Spot, ImportRun, ImportError, GeocodeCacheEntry],
        migrations: [InitialSchema1765400000000, GeocodeCache1765410000000, GeocodeCacheExpiresIndex1765420000000],
        // 起動時にマイグレーションを適用する（スキーマはマイグレーションだけで管理する）
        migrationsRun: true,
        synchronize: false,
      }),
    }),
    ImportModule,
    SpotsModule,
    GeocodeModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
