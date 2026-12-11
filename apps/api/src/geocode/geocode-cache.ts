import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** 逆ジオコーディングの結果のキャッシュ（ADR-0005）。Redis 等へ差し替えられる境界 */
export type GeocodeCache = {
  /** 保持期間内の結果。キャッシュにない（または期限切れの）場合は undefined */
  get(key: string): Promise<{ address: string | null } | undefined>;
  set(key: string, address: string | null, ttlMs: number): Promise<void>;
};

export const GEOCODE_CACHE = Symbol('GEOCODE_CACHE');

@Injectable()
export class PostgresGeocodeCache implements GeocodeCache {
  constructor(private readonly dataSource: DataSource) {}

  async get(key: string): Promise<{ address: string | null } | undefined> {
    const [row] = (await this.dataSource.query(
      'SELECT address FROM geocode_cache WHERE key = $1 AND expires_at > now()',
      [key],
    )) as { address: string | null }[];
    return row;
  }

  async set(key: string, address: string | null, ttlMs: number): Promise<void> {
    // 期限切れの行を少しずつ削除する（テーブルが増え続けないように。1 回の書き込みで消すのは最大 100 行）
    await this.dataSource.query(
      `DELETE FROM geocode_cache
        WHERE key IN (SELECT key FROM geocode_cache WHERE expires_at <= now() LIMIT 100)`,
    );
    await this.dataSource.query(
      `INSERT INTO geocode_cache (key, address, expires_at)
       VALUES ($1, $2, now() + make_interval(secs => $3))
       ON CONFLICT (key) DO UPDATE SET address = EXCLUDED.address, expires_at = EXCLUDED.expires_at`,
      [key, address, ttlMs / 1000],
    );
  }
}
