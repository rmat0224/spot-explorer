import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, type Point } from 'typeorm';

/**
 * スポット。取り込みのたびに全件が入れ替わるため、id は取り込みごとに変わる（ADR-0002）。
 * スキーマはマイグレーションで管理する（synchronize は使わない）。
 */
@Entity('spots')
export class Spot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  category: string;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  /**
   * 位置（GeoJSON の Point。座標は [経度, 緯度] の順）。
   * TypeORM が書き込み時に ST_GeomFromGeoJSON、読み込み時に ST_AsGeoJSON で変換する
   */
  @Column({ type: 'geography', spatialFeatureType: 'Point', srid: 4326 })
  location: Point;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

/** 緯度・経度から、位置の値を作る（GeoJSON は [経度, 緯度] の順であることに注意） */
export const toPoint = ({ lat, lng }: { lat: number; lng: number }): Point => ({ type: 'Point', coordinates: [lng, lat] });
