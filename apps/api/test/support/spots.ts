import type { DataSource } from 'typeorm';

export type SpotSeed = { name: string; lat: number; lng: number; category?: string; address?: string | null };

/** テスト用にスポットを直接登録する（既存のスポットは消す） */
export const replaceSpots = async (db: DataSource, spots: SpotSeed[]): Promise<void> => {
  await db.query('DELETE FROM spots');
  if (spots.length === 0) return;
  await db.query(
    `INSERT INTO spots (name, category, address, location)
     SELECT name, category, address, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
       FROM unnest($1::text[], $2::text[], $3::text[], $4::float8[], $5::float8[]) AS t(name, category, address, lat, lng)`,
    [
      spots.map((s) => s.name),
      spots.map((s) => s.category ?? 'カテゴリ'),
      spots.map((s) => (s.address === undefined ? '住所' : s.address)),
      spots.map((s) => s.lat),
      spots.map((s) => s.lng),
    ],
  );
};
