import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { MAX_RESULTS, type SearchSpotsQuery, type SearchSpotsResponse } from './search-spots.dto.ts';
import { Spot } from './spot.entity.ts';

// 検索の中心。ST_MakePoint は (経度, 緯度) の順。値は名前付きパラメーターで渡す
const CENTER = 'ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography';

@Injectable()
export class SpotsService {
  constructor(@InjectRepository(Spot) private readonly spots: Repository<Spot>) {}

  /**
   * 中心から半径 radiusKm 以内のスポットを、距離の近い順に最大 MAX_RESULTS 件返す（ADR-0004）。
   * 距離はフロント（turf.js）とそろえるため球体モデル（use_spheroid = false）で計算する。
   * PostGIS の関数は ORM に対応する API がないため式で書き、テーブル・列はエンティティのエイリアスで参照する。
   * 打ち切りの有無を判定するため、1 件多く取得する。
   */
  async search({ lat, lng, radiusKm }: SearchSpotsQuery): Promise<SearchSpotsResponse> {
    const { entities, raw } = await this.spots
      .createQueryBuilder('spot')
      .addSelect(`ST_Distance(spot.location, ${CENTER}, false)`, 'distance_meters')
      .where(`ST_DWithin(spot.location, ${CENTER}, :radiusMeters, false)`)
      .orderBy('distance_meters', 'ASC')
      .addOrderBy('spot.id', 'ASC')
      .limit(MAX_RESULTS + 1)
      .setParameters({ lat, lng, radiusMeters: radiusKm * 1000 })
      .getRawAndEntities<{ spot_id: string; distance_meters: number }>();

    // 距離は raw にだけ含まれるため、id で対応付ける（並びに依存しない）
    const distanceOf = new Map(raw.map((row) => [row.spot_id, row.distance_meters]));

    return {
      items: entities.slice(0, MAX_RESULTS).map((spot) => {
        const [spotLng, spotLat] = spot.location.coordinates;
        return {
          id: spot.id,
          name: spot.name,
          category: spot.category,
          address: spot.address,
          lat: spotLat!,
          lng: spotLng!,
          distanceMeters: distanceOf.get(spot.id)!,
        };
      }),
      truncated: entities.length > MAX_RESULTS,
    };
  }
}
