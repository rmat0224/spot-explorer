import { Column, Entity, PrimaryColumn } from 'typeorm';

/** 逆ジオコーディングの結果のキャッシュ（ADR-0005）。address が null は「住所なし」という結果 */
@Entity('geocode_cache')
export class GeocodeCacheEntry {
  @PrimaryColumn({ type: 'text' })
  key: string;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;
}
