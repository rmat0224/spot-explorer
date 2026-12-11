import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FixedGeocoder } from './fixed-geocoder.ts';
import { GeocodeCacheEntry } from './geocode-cache-entry.entity.ts';
import { GeocodeController } from './geocode.controller.ts';
import { GEOCODE_CACHE, PostgresGeocodeCache } from './geocode-cache.ts';
import { GeocodeService } from './geocode.service.ts';
import { NominatimGeocoder } from './nominatim-geocoder.ts';
import { REVERSE_GEOCODER, type ReverseGeocoder } from './reverse-geocoder.ts';

/** 取得元は環境変数で選ぶ。既定は Nominatim、E2E では GEOCODER=fixed */
const createGeocoder = (): ReverseGeocoder =>
  process.env.GEOCODER === 'fixed'
    ? new FixedGeocoder()
    : new NominatimGeocoder({
        baseUrl: process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org',
        // 連絡先はリポジトリに書かず、環境変数で渡す（ADR-0005）
        userAgent: process.env.NOMINATIM_USER_AGENT,
        timeoutMs: 5_000,
      });

@Module({
  imports: [TypeOrmModule.forFeature([GeocodeCacheEntry])],
  providers: [
    { provide: REVERSE_GEOCODER, useFactory: createGeocoder },
    { provide: GEOCODE_CACHE, useClass: PostgresGeocodeCache },
    GeocodeService,
  ],
  controllers: [GeocodeController],
})
export class GeocodeModule {}
