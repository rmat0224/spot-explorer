import type { DataSource } from 'typeorm';
import { Spot, toPoint } from '../../src/spots/spot.entity.ts';

export type SpotSeed = { name: string; lat: number; lng: number; category?: string; address?: string | null };

/** テスト用にスポットを直接登録する（既存のスポットは消す） */
export const replaceSpots = async (db: DataSource, spots: SpotSeed[]): Promise<void> => {
  await db.createQueryBuilder().delete().from(Spot).execute();
  if (spots.length === 0) return;
  await db.getRepository(Spot).insert(
    spots.map((s) => ({
      name: s.name,
      category: s.category ?? 'カテゴリ',
      address: s.address === undefined ? '住所' : s.address,
      location: toPoint(s),
    })),
  );
};
