import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MAX_RESULTS, type SearchSpotsQuery, type SearchSpotsResponse, type SpotResult } from './search-spots.dto.ts';

type Row = Omit<SpotResult, 'distanceMeters'> & { distance_meters: number };

@Injectable()
export class SpotsService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * 中心から半径 radiusKm 以内のスポットを、距離の近い順に最大 MAX_RESULTS 件返す（ADR-0004）。
   * 距離はフロント（turf.js）とそろえるため球体モデル（use_spheroid = false）で計算する。
   * 打ち切りの有無を判定するため、1 件多く取得する。
   */
  async search({ lat, lng, radiusKm }: SearchSpotsQuery): Promise<SearchSpotsResponse> {
    const rows: Row[] = await this.dataSource.query(
      `WITH center AS (SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography AS point)
       SELECT s.id, s.name, s.category, s.address,
              ST_Y(s.location::geometry) AS lat,
              ST_X(s.location::geometry) AS lng,
              ST_Distance(s.location, center.point, false) AS distance_meters
         FROM spots s, center
        WHERE ST_DWithin(s.location, center.point, $3, false)
        ORDER BY distance_meters, s.id
        LIMIT $4`,
      [lng, lat, radiusKm * 1000, MAX_RESULTS + 1],
    );

    return {
      items: rows.slice(0, MAX_RESULTS).map(({ distance_meters, ...spot }) => ({ ...spot, distanceMeters: distance_meters })),
      truncated: rows.length > MAX_RESULTS,
    };
  }
}
