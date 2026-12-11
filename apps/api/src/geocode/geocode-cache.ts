import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThanOrEqual, MoreThan, type Repository } from 'typeorm';
import { GeocodeCacheEntry } from './geocode-cache-entry.entity.ts';

/** 逆ジオコーディングの結果のキャッシュ（ADR-0005）。Redis 等へ差し替えられる境界 */
export type GeocodeCache = {
  /** 保持期間内の結果。キャッシュにない（または期限切れの）場合は undefined */
  get(key: string): Promise<{ address: string | null } | undefined>;
  set(key: string, address: string | null, ttlMs: number): Promise<void>;
};

export const GEOCODE_CACHE = Symbol('GEOCODE_CACHE');

// 1 回の書き込みで削除する期限切れの行の上限（少しずつ消し、1 回の書き込みを重くしない）
const EXPIRED_DELETE_LIMIT = 100;

/**
 * PostgreSQL のテーブルによるキャッシュ。
 * 期限の判定はアプリの時計で行う（書き込みと読み込みで同じ時計を使うため、基準はそろう）。
 */
@Injectable()
export class PostgresGeocodeCache implements GeocodeCache {
  constructor(@InjectRepository(GeocodeCacheEntry) private readonly entries: Repository<GeocodeCacheEntry>) {}

  async get(key: string): Promise<{ address: string | null } | undefined> {
    const entry = await this.entries.findOne({
      select: { address: true },
      where: { key, expiresAt: MoreThan(new Date()) },
    });
    return entry ? { address: entry.address } : undefined;
  }

  async set(key: string, address: string | null, ttlMs: number): Promise<void> {
    const now = new Date();

    // 期限切れの行を少しずつ削除する（テーブルが増え続けないように）。
    // 探してから消すまでの間に同じキーが書き込まれることがあるため、削除の条件にも期限切れを含める
    // （期限が延びたばかりの行を消さない）
    const expired = await this.entries.find({
      select: { key: true },
      where: { expiresAt: LessThanOrEqual(now) },
      take: EXPIRED_DELETE_LIMIT,
    });
    if (expired.length > 0) {
      await this.entries.delete({ key: In(expired.map((entry) => entry.key)), expiresAt: LessThanOrEqual(now) });
    }

    await this.entries.upsert({ key, address, expiresAt: new Date(now.getTime() + ttlMs) }, ['key']);
  }
}
